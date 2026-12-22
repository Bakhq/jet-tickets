-- V6.1 Security Shield: least-privilege profile/event grants and cover storage.
-- No data or bucket configuration changes. Apply only after review.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Profiles are created by the existing privileged Auth trigger, never a browser.
-- Keep RLS-protected profile reads and existing narrow UPDATE column grants.
REVOKE INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.profiles FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.events FROM PUBLIC, anon, authenticated;

-- Public cover URLs keep working (bucket stays public). Listing and management
-- are separate Storage operations governed by RLS. Only an authenticated,
-- non-anonymous organizer may upload/list in their own folder.
DROP POLICY "Authenticated users manage event covers 1lc5bn3_0" ON storage.objects;
DROP POLICY "Authenticated users manage event covers 1lc5bn3_1" ON storage.objects;
DROP POLICY "Authenticated users manage event covers 1lc5bn3_2" ON storage.objects;
DROP POLICY "Authenticated users manage event covers 1lc5bn3_3" ON storage.objects;

CREATE POLICY jetuna_cover_organizer_insert ON storage.objects
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'event-covers');
CREATE POLICY jetuna_cover_organizer_list ON storage.objects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (bucket_id = 'event-covers');

ALTER POLICY jetuna_cover_owner_insert ON storage.objects TO anon, authenticated
  WITH CHECK (
    bucket_id <> 'event-covers' OR (
      NOT coalesce((SELECT (auth.jwt()->>'is_anonymous')::boolean), false)
      AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND EXISTS (SELECT 1 FROM public.profiles p
                  WHERE p.id = (SELECT auth.uid()) AND p.role = 'organizer')
    )
  );

CREATE POLICY jetuna_cover_owner_list ON storage.objects
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    bucket_id <> 'event-covers' OR (
      NOT coalesce((SELECT (auth.jwt()->>'is_anonymous')::boolean), false)
      AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND EXISTS (SELECT 1 FROM public.profiles p
                  WHERE p.id = (SELECT auth.uid()) AND p.role = 'organizer')
    )
  );

-- Existing covers are immutable to all client roles, even if a future
-- permissive policy is added. Replacing an artwork requires a fresh object
-- and a new moderated event revision. Trusted service-side cleanup is separate.
ALTER POLICY jetuna_cover_owner_update ON storage.objects TO anon, authenticated
  USING (bucket_id <> 'event-covers') WITH CHECK (bucket_id <> 'event-covers');
ALTER POLICY jetuna_cover_owner_delete ON storage.objects TO anon, authenticated
  USING (bucket_id <> 'event-covers');

DO $$
DECLARE r text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE) THEN
    RAISE EXCEPTION 'Moderation must remain enabled';
  END IF;
  IF (SELECT count(*) FROM pg_policies
      WHERE schemaname='public' AND permissive='RESTRICTIVE' AND cmd='INSERT'
      AND tablename IN ('orders','order_items') AND with_check='false'
      AND roles @> ARRAY['anon','authenticated']::name[]) <> 2 THEN
    RAISE EXCEPTION 'Checkout maintenance policy missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='event-covers'
       AND public IS TRUE AND file_size_limit=5242880
       AND allowed_mime_types @> ARRAY['image/jpeg','image/png','image/webp']::text[]
       AND cardinality(allowed_mime_types)=3) THEN
    RAISE EXCEPTION 'Unexpected event cover bucket configuration';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='storage.objects'::regclass) THEN
    RAISE EXCEPTION 'Storage RLS must remain enabled';
  END IF;
  FOR r IN SELECT unnest(ARRAY['anon','authenticated']) LOOP
    IF has_table_privilege(r,'public.profiles','INSERT,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR has_any_column_privilege(r,'public.profiles','INSERT,REFERENCES')
       OR has_table_privilege(r,'public.events','TRUNCATE,REFERENCES,TRIGGER')
       OR has_any_column_privilege(r,'public.events','REFERENCES') THEN
      RAISE EXCEPTION 'Unexpected inherited profile/event privilege';
    END IF;
    IF has_column_privilege(r,'public.profiles','role','UPDATE')
       OR has_column_privilege(r,'public.profiles','is_admin','UPDATE') THEN
      RAISE EXCEPTION 'Privileged profile fields must remain immutable';
    END IF;
  END LOOP;
  IF NOT has_table_privilege('authenticated','public.profiles','SELECT')
     OR NOT has_column_privilege('authenticated','public.profiles','full_name','UPDATE')
     OR NOT has_table_privilege('anon','public.events','SELECT') THEN
    RAISE EXCEPTION 'Required public/profile access missing';
  END IF;
END $$;
COMMIT;
