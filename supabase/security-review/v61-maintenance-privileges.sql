-- REVIEW ONLY: not an applied migration. Validate on a disposable/staging DB
-- before generating a migration through Supabase CLI and requesting approval.
-- Keep RLS, existing SELECT access, service roles and all data unchanged.
BEGIN;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.orders, public.order_items, public.ticket_tiers FROM PUBLIC, anon, authenticated;

-- Abort the transaction if inherited grants defeat the intended restriction.
DO $$
DECLARE r text; t text; p text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    FOREACH t IN ARRAY ARRAY['orders','order_items','ticket_tiers'] LOOP
      FOREACH p IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
        IF has_table_privilege(r, 'public.' || t, p) THEN
          RAISE EXCEPTION 'Unexpected inherited write privilege';
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE) THEN
    RAISE EXCEPTION 'Moderation must remain enabled';
  END IF;
END $$;
-- Intentionally roll back; replace only in an explicitly approved migration.
ROLLBACK;
