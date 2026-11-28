-- New accounts (first 7 days) can start 3 message requests a day instead of 10.
CREATE OR REPLACE FUNCTION public.check_message_rate_limit(user_id_param uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  rate_limits record;
  _joined timestamptz;
  _daily_cap integer := 10;
BEGIN
  SELECT created_at INTO _joined FROM auth.users WHERE id = user_id_param;
  IF _joined IS NULL OR _joined > now() - interval '7 days' THEN
    _daily_cap := 3;
  END IF;

  SELECT requests_sent, requests_declined INTO rate_limits
  FROM public.user_message_limits
  WHERE user_id = user_id_param AND date = CURRENT_DATE;

  IF rate_limits.requests_sent >= _daily_cap THEN RETURN false; END IF;
  -- 3 declines in a day = throttled for the day
  IF rate_limits.requests_declined >= 3 THEN RETURN false; END IF;
  RETURN true;
END;
$function$;
