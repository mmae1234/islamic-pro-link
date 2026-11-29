-- =====================================================================
-- 1) Job posts expire 60 days after posting (or after the last renewal)
--    unless they have their own closing date.
-- 2) Job alerts: daily email (job-alerts edge function, 9:40 AM Pacific) to
--    members open to work / internships / volunteering, for matching posts
--    from the last 7 days they haven't been sent yet.
-- 3) Page managers: the owner of a business or organization can let approved
--    team members manage the page (edit it, post events and jobs).
-- =====================================================================

-- ---------- 1) Expiry ----------
ALTER TABLE public.opportunities ADD COLUMN IF NOT EXISTS renewed_at timestamptz;

CREATE OR REPLACE FUNCTION public.opportunity_is_live(o public.opportunities)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT NOT o.hidden
     AND coalesce(o.closes_on, (coalesce(o.renewed_at, o.created_at) + interval '60 days')::date)
         >= (now() AT TIME ZONE 'America/Los_Angeles')::date;
$$;
GRANT EXECUTE ON FUNCTION public.opportunity_is_live(public.opportunities) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_opportunities(_kind text DEFAULT NULL::text, _search text DEFAULT NULL::text, _business_id uuid DEFAULT NULL::uuid, _id uuid DEFAULT NULL::uuid, _limit integer DEFAULT 100)
RETURNS TABLE(id uuid, business_id uuid, business_name text, business_logo_url text, business_kind text, kind text, title text, description text, workplace text, city text, state text, country text, pay text, apply_url text, closes_on date, created_at timestamp with time zone)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT o.id, o.business_id, b.name, b.logo_url, b.kind, o.kind, o.title, o.description, o.workplace,
         o.city, o.state, o.country, o.pay,
         CASE WHEN auth.uid() IS NOT NULL THEN o.apply_url END,
         o.closes_on, o.created_at
  FROM public.opportunities o
  JOIN public.business_accounts b ON b.id = o.business_id
  WHERE public.opportunity_is_live(o)
    AND b.status IN ('published', 'active')
    AND (b.kind = 'business' OR b.verified)
    AND NOT public.is_suspended(b.owner_id)
    AND (_kind IS NULL OR o.kind = _kind)
    AND (_business_id IS NULL OR o.business_id = _business_id)
    AND (_id IS NULL OR o.id = _id)
    AND (_search IS NULL OR o.title ILIKE '%' || _search || '%' OR o.description ILIKE '%' || _search || '%'
         OR b.name ILIKE '%' || _search || '%' OR o.city ILIKE '%' || _search || '%')
  ORDER BY coalesce(o.renewed_at, o.created_at) DESC
  LIMIT least(coalesce(_limit, 100), 200);
$function$;

-- ---------- 3) Managers (before alerts, since posting rights change) ----------
CREATE OR REPLACE FUNCTION public.can_manage_listing(_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.business_accounts WHERE id = _business_id AND owner_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.business_members m
                 WHERE m.business_id = _business_id AND m.user_id = auth.uid() AND m.role = 'admin');
$function$;

CREATE OR REPLACE FUNCTION public.can_manage_org(_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.business_accounts b WHERE b.id = _org_id AND b.kind = 'organization'
                 AND (b.owner_id = auth.uid()
                      OR EXISTS (SELECT 1 FROM public.business_members m
                                 WHERE m.business_id = b.id AND m.user_id = auth.uid() AND m.role = 'admin')));
$function$;

-- Managers are set only through set_business_manager (owner only).
DROP POLICY IF EXISTS "Owner or admin can manage members" ON public.business_members;
DROP POLICY IF EXISTS "Owner or admin can update members" ON public.business_members;
DROP POLICY IF EXISTS "Owner or admin can delete members" ON public.business_members;

CREATE OR REPLACE FUNCTION public.set_business_manager(_business_id uuid, _user_id uuid, _on boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.business_accounts WHERE id = _business_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the page owner can change managers';
  END IF;
  IF _on THEN
    IF NOT EXISTS (SELECT 1 FROM public.professional_business_links
                   WHERE business_id = _business_id AND professional_user_id = _user_id AND status = 'approved') THEN
      RAISE EXCEPTION 'Only approved team members can be managers';
    END IF;
    IF public.is_suspended(_user_id) THEN RAISE EXCEPTION 'This member can''t be a manager'; END IF;
    DELETE FROM public.business_members WHERE business_id = _business_id AND user_id = _user_id;
    INSERT INTO public.business_members (business_id, user_id, role) VALUES (_business_id, _user_id, 'admin');
  ELSE
    DELETE FROM public.business_members WHERE business_id = _business_id AND user_id = _user_id;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_business_manager(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_business_manager(uuid, uuid, boolean) TO authenticated;

-- Removing someone from the team also removes their manager rights.
CREATE OR REPLACE FUNCTION public.drop_manager_on_delink()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.status::text <> 'approved' THEN
    DELETE FROM public.business_members
    WHERE business_id = OLD.business_id AND user_id = OLD.professional_user_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.drop_manager_on_delink() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS drop_manager_on_delink_trg ON public.professional_business_links;
CREATE TRIGGER drop_manager_on_delink_trg
  AFTER UPDATE OF status OR DELETE ON public.professional_business_links
  FOR EACH ROW EXECUTE FUNCTION public.drop_manager_on_delink();

-- Pages the signed-in member owns or manages.
CREATE OR REPLACE FUNCTION public.my_managed_businesses()
RETURNS TABLE(id uuid, name text, kind text, logo_url text, verified boolean, is_owner boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT b.id, b.name, b.kind, b.logo_url, b.verified, b.owner_id = auth.uid()
  FROM public.business_accounts b
  WHERE auth.uid() IS NOT NULL
    AND (b.owner_id = auth.uid()
         OR EXISTS (SELECT 1 FROM public.business_members m
                    WHERE m.business_id = b.id AND m.user_id = auth.uid() AND m.role = 'admin'))
  ORDER BY (b.owner_id = auth.uid()) DESC, b.name;
$$;
REVOKE EXECUTE ON FUNCTION public.my_managed_businesses() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_managed_businesses() TO authenticated;

-- Owner's team list: who is a manager.
CREATE OR REPLACE FUNCTION public.list_business_managers(_business_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT m.user_id FROM public.business_members m
  WHERE m.business_id = _business_id AND m.role = 'admin' AND public.can_manage_listing(_business_id);
$$;
REVOKE EXECUTE ON FUNCTION public.list_business_managers(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_business_managers(uuid) TO authenticated;

-- ---------- 2) Job alerts ----------
CREATE TABLE IF NOT EXISTS public.job_alerts_sent (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, opportunity_id)
);
ALTER TABLE public.job_alerts_sent ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.job_alerts_sent FROM anon, authenticated;

-- Returns one row per member to email, with up to 10 matching posts, and
-- records them as sent (so a failed send is not retried — no double emails).
CREATE OR REPLACE FUNCTION public.job_alert_batch()
RETURNS TABLE(user_id uuid, email text, first_name text, jobs jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  WITH live AS (
    SELECT o.*, b.name AS business_name, b.owner_id
    FROM public.opportunities o
    JOIN public.business_accounts b ON b.id = o.business_id
    WHERE public.opportunity_is_live(o)
      AND coalesce(o.renewed_at, o.created_at) > now() - interval '7 days'
      AND b.status IN ('published', 'active')
      AND (b.kind = 'business' OR b.verified)
      AND NOT public.is_suspended(b.owner_id)
  ),
  members AS (
    SELECT pp.user_id, pp.open_to, pp.country, pp.state_province,
           EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id AND e.is_current) AS is_student,
           p.first_name, u.email::text AS email
    FROM public.professional_profiles pp
    JOIN public.profiles p ON p.user_id = pp.user_id
    JOIN auth.users u ON u.id = pp.user_id
    WHERE coalesce(p.email_alerts, true)
      AND u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL
      AND NOT public.is_suspended(pp.user_id)
      AND (coalesce(array_length(pp.open_to, 1), 0) > 0
           OR EXISTS (SELECT 1 FROM public.professional_education e WHERE e.user_id = pp.user_id AND e.is_current))
  ),
  matches AS (
    SELECT m.user_id, m.email, m.first_name, l.id AS opp_id, l.kind, l.title, l.business_name,
           l.workplace, l.city, l.state, coalesce(l.renewed_at, l.created_at) AS posted
    FROM members m
    JOIN live l ON (
         (l.kind = 'job' AND 'job_seeking' = ANY (m.open_to))
      OR (l.kind = 'contract' AND (m.open_to && ARRAY['job_seeking', 'freelance']))
      OR (l.kind = 'internship' AND ('internship' = ANY (m.open_to) OR m.is_student))
      OR (l.kind = 'volunteer' AND 'volunteering' = ANY (m.open_to)))
    WHERE l.owner_id <> m.user_id
      AND l.created_by IS DISTINCT FROM m.user_id
      AND NOT EXISTS (SELECT 1 FROM public.business_members bm WHERE bm.business_id = l.business_id AND bm.user_id = m.user_id)
      AND (l.workplace = 'remote' OR l.country IS NULL OR m.country IS NULL
           OR (lower(l.country) = lower(m.country)
               AND (l.state IS NULL OR m.state_province IS NULL OR lower(l.state) = lower(m.state_province))))
      AND NOT EXISTS (SELECT 1 FROM public.job_alerts_sent s WHERE s.user_id = m.user_id AND s.opportunity_id = l.id)
  ),
  ranked AS (
    SELECT *, row_number() OVER (PARTITION BY matches.user_id ORDER BY posted DESC) AS rn FROM matches
  ),
  picked AS (SELECT * FROM ranked WHERE rn <= 10),
  logged AS (
    INSERT INTO public.job_alerts_sent (user_id, opportunity_id)
    SELECT picked.user_id, picked.opp_id FROM picked
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT picked.user_id, picked.email, picked.first_name,
         jsonb_agg(jsonb_build_object('id', opp_id, 'kind', kind, 'title', title, 'business', business_name,
                                      'workplace', workplace, 'city', city, 'state', state) ORDER BY posted DESC)
  FROM picked
  WHERE (SELECT count(*) FROM logged) >= 0
  GROUP BY picked.user_id, picked.email, picked.first_name;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.job_alert_batch() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.job_alert_batch() TO service_role;

CREATE OR REPLACE FUNCTION public.ping_job_alerts()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _secret text;
BEGIN
  SELECT decrypted_secret INTO _secret FROM vault.decrypted_secrets WHERE name = 'digest_secret';
  IF _secret IS NULL THEN
    RAISE WARNING 'job alerts skipped: digest_secret missing';
    RETURN;
  END IF;
  PERFORM net.http_post(
    url := 'https://zhtfygjxnyxqsmeoipst.supabase.co/functions/v1/job-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpodGZ5Z2p4bnl4cXNtZW9pcHN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM4NTc3OTgsImV4cCI6MjA2OTQzMzc5OH0.e6BfsKvqmRYiRLO4DLqvylmV7smrlmVKBmKjRq2i5zw', -- gitleaks:allow (public anon key)
      'x-digest-secret', _secret),
    body := '{}'::jsonb);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ping_job_alerts() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE _job bigint;
BEGIN
  SELECT jobid INTO _job FROM cron.job WHERE jobname = 'job-alerts-daily';
  IF _job IS NOT NULL THEN PERFORM cron.unschedule(_job); END IF;
  PERFORM cron.schedule('job-alerts-daily', '40 17 * * *', 'SELECT public.ping_job_alerts();');
END $$;

NOTIFY pgrst, 'reload schema';
