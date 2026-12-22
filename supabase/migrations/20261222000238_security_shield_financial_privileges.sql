-- V6.1 Security Shield: approved maintenance-period privilege reduction.
-- No data changes; do not apply to production until separately approved.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Direct mutations are unnecessary while sales and tier editing are disabled.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON
  public.orders, public.order_items, public.ticket_tiers FROM PUBLIC, anon, authenticated;
-- Guest financial history is intentionally not exposed. Authenticated owner
-- and organizer SELECT access remains subject to existing RLS.
REVOKE SELECT ON public.orders, public.order_items FROM PUBLIC, anon;

DO $$
DECLARE r text; t text; p text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    FOREACH t IN ARRAY ARRAY['orders','order_items','ticket_tiers'] LOOP
      FOREACH p IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
        IF has_table_privilege(r, 'public.' || t, p) THEN
          RAISE EXCEPTION 'Unexpected inherited table privilege';
        END IF;
      END LOOP;
      FOREACH p IN ARRAY ARRAY['INSERT','UPDATE','REFERENCES'] LOOP
        IF has_any_column_privilege(r, 'public.' || t, p) THEN
          RAISE EXCEPTION 'Unexpected inherited column privilege';
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
  IF has_table_privilege('anon','public.orders','SELECT')
     OR has_table_privilege('anon','public.order_items','SELECT')
     OR has_any_column_privilege('anon','public.orders','SELECT')
     OR has_any_column_privilege('anon','public.order_items','SELECT')
     OR NOT has_table_privilege('anon','public.ticket_tiers','SELECT')
     OR NOT has_table_privilege('authenticated','public.orders','SELECT')
     OR NOT has_table_privilege('authenticated','public.order_items','SELECT')
     OR NOT has_table_privilege('authenticated','public.ticket_tiers','SELECT')
  THEN RAISE EXCEPTION 'Financial read grant invariant failed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE) THEN
    RAISE EXCEPTION 'Moderation must remain enabled';
  END IF;
  IF (SELECT count(*) FROM pg_policies
      WHERE schemaname='public' AND permissive='RESTRICTIVE' AND cmd='INSERT'
      AND tablename IN ('orders','order_items') AND with_check='false'
      AND roles @> ARRAY['anon','authenticated']::name[]) <> 2 THEN
    RAISE EXCEPTION 'Checkout maintenance policy missing';
  END IF;
END $$;
COMMIT;
