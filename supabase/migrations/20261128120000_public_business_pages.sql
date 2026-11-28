-- Business pages and approved organization pages are public (shareable,
-- indexable). Contact details (get_business_contact) and the team list
-- (get_business_team) stay members-only. Unapproved organizations stay
-- visible only to their owner and admins.
DROP FUNCTION IF EXISTS public.get_business_by_id(uuid);
CREATE FUNCTION public.get_business_by_id(_id uuid)
RETURNS TABLE(id uuid, name text, sector text, bio text, services text, country text, state text, city text,
              website text, logo_url text, verified boolean, created_at timestamp with time zone,
              kind text, org_type text, cover_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT ba.id, ba.name, ba.sector, ba.bio, ba.services, ba.country, ba.state, ba.city,
         ba.website, ba.logo_url, ba.verified, ba.created_at, ba.kind, ba.org_type, ba.cover_url
  FROM business_accounts ba
  WHERE ba.id = _id
    AND ba.status IN ('published', 'active')
    AND (ba.kind = 'business' OR ba.verified
         OR (auth.uid() IS NOT NULL AND (ba.owner_id = auth.uid() OR public.is_admin(auth.uid()))));
$$;
REVOKE EXECUTE ON FUNCTION public.get_business_by_id(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_business_by_id(uuid) TO anon, authenticated, service_role;

-- Member profile of a business account -> link to its business page.
CREATE OR REPLACE FUNCTION public.get_business_id_for_owner(_owner uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT ba.id FROM business_accounts ba
  WHERE ba.owner_id = _owner
    AND ba.status IN ('published', 'active')
    AND (ba.kind = 'business' OR ba.verified)
  ORDER BY ba.created_at
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.get_business_id_for_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_business_id_for_owner(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
