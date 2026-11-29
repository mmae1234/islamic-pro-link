-- Job alerts, quieter and opt-out-able:
--   * own on/off switch (profiles.job_alerts), separate from message alerts
--   * only members with an "Open to" tag for work/freelance/internships/volunteering
--     (students no longer included automatically)
--   * weekly (Mondays 9:40 AM Pacific) instead of daily
--   * one-click unsubscribe link (handled by the job-alerts function)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS job_alerts boolean NOT NULL DEFAULT true;
GRANT SELECT (job_alerts), INSERT (job_alerts), UPDATE (job_alerts) ON public.profiles TO authenticated;

-- Used by the unsubscribe link (service role only).
CREATE OR REPLACE FUNCTION public.stop_job_alerts(_user_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  UPDATE public.profiles SET job_alerts = false WHERE user_id = _user_id;
$$;
REVOKE EXECUTE ON FUNCTION public.stop_job_alerts(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stop_job_alerts(uuid) TO service_role;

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
           p.first_name, u.email::text AS email
    FROM public.professional_profiles pp
    JOIN public.profiles p ON p.user_id = pp.user_id
    JOIN auth.users u ON u.id = pp.user_id
    WHERE coalesce(p.job_alerts, true)
      AND u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL
      AND NOT public.is_suspended(pp.user_id)
      AND pp.open_to && ARRAY['job_seeking', 'freelance', 'internship', 'volunteering']
  ),
  matches AS (
    SELECT m.user_id, m.email, m.first_name, l.id AS opp_id, l.kind, l.title, l.business_name,
           l.workplace, l.city, l.state, coalesce(l.renewed_at, l.created_at) AS posted
    FROM members m
    JOIN live l ON (
         (l.kind = 'job' AND 'job_seeking' = ANY (m.open_to))
      OR (l.kind = 'contract' AND (m.open_to && ARRAY['job_seeking', 'freelance']))
      OR (l.kind = 'internship' AND 'internship' = ANY (m.open_to))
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

DO $$
DECLARE _job bigint;
BEGIN
  SELECT jobid INTO _job FROM cron.job WHERE jobname = 'job-alerts-daily';
  IF _job IS NOT NULL THEN PERFORM cron.unschedule(_job); END IF;
  SELECT jobid INTO _job FROM cron.job WHERE jobname = 'job-alerts-weekly';
  IF _job IS NOT NULL THEN PERFORM cron.unschedule(_job); END IF;
  PERFORM cron.schedule('job-alerts-weekly', '40 17 * * 1', 'SELECT public.ping_job_alerts();');
END $$;

NOTIFY pgrst, 'reload schema';
