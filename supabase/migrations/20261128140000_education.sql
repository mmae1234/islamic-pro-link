-- =====================================================================
-- Education: up to 10 schools per member (degree level, field, year or
-- "currently studying"). Members currently studying show as students.
--   * professional_education table (owner edits; signed-in members read)
--   * professional_profiles.university is kept in sync with the most recent
--     school, so cards and older code keep working
--   * Find Professionals: University filter matches any school; new
--     _students filter; is_student column
--   * "Internships" added to Open to tags
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.professional_education (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school text NOT NULL CHECK (length(btrim(school)) BETWEEN 2 AND 200),
  degree_level text CHECK (degree_level IN ('high_school','certificate','associate','bachelor','master','professional','doctorate','other')),
  field_of_study text CHECK (field_of_study IS NULL OR length(field_of_study) <= 150),
  grad_year integer CHECK (grad_year IS NULL OR grad_year BETWEEN 1940 AND 2045),
  is_current boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS professional_education_user_idx ON public.professional_education(user_id);
CREATE INDEX IF NOT EXISTS professional_education_school_idx ON public.professional_education(lower(school));
ALTER TABLE public.professional_education ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can read education" ON public.professional_education;
CREATE POLICY "Members can read education" ON public.professional_education
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()) OR (
    NOT public.is_suspended(user_id)
    AND NOT EXISTS (SELECT 1 FROM public.blocked_users b
                    WHERE (b.blocker_id = auth.uid() AND b.blocked_id = user_id)
                       OR (b.blocker_id = user_id AND b.blocked_id = auth.uid()))));
DROP POLICY IF EXISTS "Members manage their own education" ON public.professional_education;
CREATE POLICY "Members manage their own education" ON public.professional_education
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
REVOKE ALL ON public.professional_education FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.professional_education TO authenticated;

-- At most 10 entries per member.
CREATE OR REPLACE FUNCTION public.guard_education_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF (SELECT count(*) FROM public.professional_education WHERE user_id = NEW.user_id) >= 10 THEN
    RAISE EXCEPTION 'You can add up to 10 schools';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_education_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_education_count_trg ON public.professional_education;
CREATE TRIGGER guard_education_count_trg BEFORE INSERT ON public.professional_education
  FOR EACH ROW EXECUTE FUNCTION public.guard_education_count();

-- Keep professional_profiles.university = most recent school.
CREATE OR REPLACE FUNCTION public.sync_primary_university()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := coalesce(NEW.user_id, OLD.user_id); _school text;
BEGIN
  SELECT e.school INTO _school FROM public.professional_education e
  WHERE e.user_id = _uid
  ORDER BY e.is_current DESC, e.grad_year DESC NULLS LAST, e.position
  LIMIT 1;
  UPDATE public.professional_profiles SET university = _school
  WHERE user_id = _uid AND university IS DISTINCT FROM _school;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_primary_university() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS sync_primary_university_trg ON public.professional_education;
CREATE TRIGGER sync_primary_university_trg AFTER INSERT OR UPDATE OR DELETE ON public.professional_education
  FOR EACH ROW EXECUTE FUNCTION public.sync_primary_university();

-- Carry over existing single universities.
INSERT INTO public.professional_education (user_id, school, position)
SELECT pp.user_id, btrim(pp.university), 0
FROM public.professional_profiles pp
WHERE length(btrim(coalesce(pp.university, ''))) BETWEEN 2 AND 200
  AND NOT EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id);

-- Internships tag
ALTER TABLE public.professional_profiles DROP CONSTRAINT IF EXISTS professional_profiles_open_to_chk;
ALTER TABLE public.professional_profiles ADD CONSTRAINT professional_profiles_open_to_chk
  CHECK (open_to <@ ARRAY['hiring','job_seeking','internship','cofounding','volunteering','speaking','freelance']::text[]);

DROP FUNCTION IF EXISTS public.list_professional_directory(text,text,text,text,text,boolean,boolean,text,integer,integer,text[],text[],text[],integer,integer,text,text[]);

CREATE FUNCTION public.list_professional_directory(
  _country text DEFAULT NULL,
  _state_province text DEFAULT NULL,
  _city text DEFAULT NULL,
  _sector text DEFAULT NULL,
  _occupation text DEFAULT NULL,
  _is_mentor boolean DEFAULT NULL,
  _is_seeking_mentor boolean DEFAULT NULL,
  _search text DEFAULT NULL,
  _limit integer DEFAULT 50,
  _offset integer DEFAULT 0,
  _universities text[] DEFAULT NULL,
  _languages text[] DEFAULT NULL,
  _skills text[] DEFAULT NULL,
  _min_experience integer DEFAULT NULL,
  _max_experience integer DEFAULT NULL,
  _gender text DEFAULT NULL,
  _open_to text[] DEFAULT NULL,
  _students boolean DEFAULT NULL
)
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text,
  avatar_url text,
  occupation text,
  sector text,
  city text,
  state_province text,
  country text,
  is_mentor boolean,
  is_seeking_mentor boolean,
  experience_years integer,
  open_to text[],
  is_student boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    pp.user_id,
    p.first_name,
    p.last_name,
    pp.avatar_url,
    pp.occupation,
    pp.sector,
    pp.city,
    pp.state_province,
    pp.country,
    pp.is_mentor,
    pp.is_seeking_mentor,
    pp.experience_years,
    coalesce(pp.open_to, ARRAY[]::text[]),
    EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id AND e.is_current)
  FROM public.professional_profiles pp
  JOIN public.profiles p ON p.user_id = pp.user_id
  WHERE auth.uid() IS NOT NULL
    AND pp.user_id <> auth.uid()
    -- Hide profiles with no name (review item: nameless test/abandoned profiles)
    AND nullif(btrim(p.first_name), '') IS NOT NULL
    AND NOT public.is_suspended(pp.user_id)
    AND (_country IS NULL OR pp.country = _country)
    AND (_state_province IS NULL OR pp.state_province = _state_province)
    AND (_city IS NULL OR pp.city = _city)
    AND (_sector IS NULL OR pp.sector = _sector)
    AND (_occupation IS NULL OR pp.occupation = _occupation)
    AND (_is_mentor IS NULL OR pp.is_mentor = _is_mentor)
    AND (_is_seeking_mentor IS NULL OR pp.is_seeking_mentor = _is_seeking_mentor)
    AND (
      _search IS NULL
      OR p.first_name ILIKE '%' || _search || '%'
      OR p.last_name ILIKE '%' || _search || '%'
      OR pp.occupation ILIKE '%' || _search || '%'
      OR pp.sector ILIKE '%' || _search || '%'
      OR pp.city ILIKE '%' || _search || '%'
      OR pp.state_province ILIKE '%' || _search || '%'
      OR pp.country ILIKE '%' || _search || '%'
      OR pp.university ILIKE '%' || _search || '%'
      OR EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id
                 AND (e.school ILIKE '%' || _search || '%' OR e.field_of_study ILIKE '%' || _search || '%'))
      OR EXISTS (SELECT 1 FROM unnest(pp.skills) s WHERE s ILIKE '%' || _search || '%')
    )
    -- Multi-select filters: match ANY selected value (case-insensitive)
    AND (coalesce(cardinality(_universities), 0) = 0
         OR lower(pp.university) IN (SELECT lower(x) FROM unnest(_universities) x)
         OR EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id
                    AND lower(e.school) IN (SELECT lower(x) FROM unnest(_universities) x)))
    AND (_students IS NOT TRUE
         OR EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id AND e.is_current))
    AND (coalesce(cardinality(_languages), 0) = 0
         OR EXISTS (SELECT 1 FROM unnest(pp.languages) l
                    WHERE lower(l) IN (SELECT lower(x) FROM unnest(_languages) x)))
    AND (coalesce(cardinality(_skills), 0) = 0
         OR EXISTS (SELECT 1 FROM unnest(pp.skills) s
                    WHERE lower(s) IN (SELECT lower(x) FROM unnest(_skills) x)))
    AND (_min_experience IS NULL OR coalesce(pp.experience_years, 0) >= _min_experience)
    AND (_max_experience IS NULL OR coalesce(pp.experience_years, 0) <= _max_experience)
    AND (_gender IS NULL OR lower(pp.gender) = lower(_gender))
    AND (coalesce(cardinality(_open_to), 0) = 0 OR pp.open_to && _open_to)
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = pp.user_id)
         OR (b.blocker_id = pp.user_id AND b.blocked_id = auth.uid())
    )
  ORDER BY pp.updated_at DESC
  LIMIT GREATEST(1, LEAST(_limit, 100))
  OFFSET GREATEST(0, _offset);
$$;
REVOKE EXECUTE ON FUNCTION public.list_professional_directory(text,text,text,text,text,boolean,boolean,text,integer,integer,text[],text[],text[],integer,integer,text,text[],boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_professional_directory(text,text,text,text,text,boolean,boolean,text,integer,integer,text[],text[],text[],integer,integer,text,text[],boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
