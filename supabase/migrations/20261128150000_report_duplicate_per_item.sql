-- Duplicate-report rule was "one report per person per 24h", which blocked
-- reporting a different message, event or job from the same person (and
-- reporting a listing after reporting its owner). Now a duplicate is the same
-- reporter + same person + same item within 24h. The 5-per-day cap stays.
CREATE OR REPLACE FUNCTION public.guard_abuse_report_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _trimmed_reason text;
  _recent_count integer;
  _duplicate_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NEW.reporter_id <> auth.uid() THEN RAISE EXCEPTION 'Reporter must match the authenticated user'; END IF;
  IF NEW.accused_id IS NULL OR NEW.accused_id = NEW.reporter_id THEN RAISE EXCEPTION 'Invalid accused user'; END IF;

  _trimmed_reason := btrim(coalesce(NEW.reason, ''));
  IF length(_trimmed_reason) = 0 THEN RAISE EXCEPTION 'Report reason cannot be empty'; END IF;
  IF length(_trimmed_reason) > 200 THEN RAISE EXCEPTION 'Report reason too long (max 200 characters)'; END IF;
  NEW.reason := _trimmed_reason;
  IF NEW.details IS NOT NULL AND length(NEW.details) > 2000 THEN
    RAISE EXCEPTION 'Report details too long (max 2000 characters)';
  END IF;

  -- Per-day cap: max 5 reports in any rolling 24h window
  SELECT count(*) INTO _recent_count FROM public.abuse_reports
  WHERE reporter_id = NEW.reporter_id AND created_at > now() - interval '24 hours';
  IF _recent_count >= 5 THEN RAISE EXCEPTION 'Daily report limit reached (5 per 24 hours)'; END IF;

  -- No duplicate report of the same thing within 24h
  SELECT count(*) INTO _duplicate_count FROM public.abuse_reports
  WHERE reporter_id = NEW.reporter_id
    AND accused_id = NEW.accused_id
    AND message_id IS NOT DISTINCT FROM NEW.message_id
    AND business_id IS NOT DISTINCT FROM NEW.business_id
    AND event_id IS NOT DISTINCT FROM NEW.event_id
    AND opportunity_id IS NOT DISTINCT FROM NEW.opportunity_id
    AND created_at > now() - interval '24 hours';
  IF _duplicate_count > 0 THEN RAISE EXCEPTION 'You already reported this in the last 24 hours'; END IF;

  RETURN NEW;
END;
$function$;
