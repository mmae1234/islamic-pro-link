-- Edit Profile saves with an upsert, and PostgREST's upsert also writes
-- user_id in its ON CONFLICT DO UPDATE. Since 20260428070152 limited UPDATE on
-- profiles to named columns, user_id wasn't one of them, so every Edit Profile
-- save failed with "permission denied for table profiles".
-- Safe: the update policy's USING and WITH CHECK both require
-- user_id = auth.uid(), so the value can't actually change.
GRANT UPDATE (user_id) ON public.profiles TO authenticated;
