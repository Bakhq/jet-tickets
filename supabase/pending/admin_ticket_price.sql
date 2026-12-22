-- Staged migration. Do not apply to production until explicitly approved.
-- Deliberate, narrow pricing operation; direct financial table writes stay revoked.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE)
 OR (SELECT count(*) FROM pg_policies
     WHERE schemaname='public' AND tablename IN ('orders','order_items')
       AND permissive='RESTRICTIVE' AND cmd='INSERT' AND with_check='false'
       AND roles @> ARRAY['anon','authenticated']::name[]) <> 2
 THEN RAISE EXCEPTION 'Maintenance and moderation must remain enabled'; END IF;
 IF EXISTS (
   SELECT 1 FROM (VALUES ('anon'),('authenticated')) AS r(name)
   CROSS JOIN (VALUES ('public.orders'),('public.order_items'),('public.ticket_tiers')) AS t(name)
   WHERE has_table_privilege(r.name,t.name,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      OR has_any_column_privilege(r.name,t.name,'INSERT,UPDATE,REFERENCES')
 ) THEN RAISE EXCEPTION 'Unexpected client financial mutation privileges'; END IF;
END $$;

-- Pending-review tier prices are visible only to verified administrators (in
-- addition to the existing owner and public active-event SELECT policies).
CREATE POLICY ticket_tiers_editor_price_read ON public.ticket_tiers
 FOR SELECT TO authenticated
 USING (
  (SELECT auth.uid()) IS NOT NULL
  AND NOT coalesce((SELECT (auth.jwt()->>'is_anonymous')::boolean),false)
  AND (SELECT auth.jwt()->>'aal')='aal2'
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.is_admin)
  AND EXISTS (SELECT 1 FROM public.events e WHERE e.id=ticket_tiers.event_id AND e.status='pending_review' AND e.event_date >= (now() AT TIME ZONE 'Europe/Moscow')::date)
 );

-- The operation belongs in the non-exposed schema. Its wrapper is INVOKER.
-- This is intentionally privileged so we can retain the complete financial
-- GRANT revocation, lock related rows, and check references invisible via RLS.
CREATE FUNCTION jetuna_private.admin_set_ticket_price(
 p_event_id uuid, p_tier_id uuid, p_price integer,
 p_expected_revision bigint, p_expected_price integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 e public.events%ROWTYPE;
 t public.ticket_tiers%ROWTYPE;
 changed_id uuid;
BEGIN
 IF auth.uid() IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.is_admin)
 THEN RAISE EXCEPTION 'Administrator with MFA required' USING ERRCODE='42501'; END IF;

 IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE)
 OR (SELECT count(*) FROM pg_policies
     WHERE schemaname='public' AND tablename IN ('orders','order_items')
       AND permissive='RESTRICTIVE' AND cmd='INSERT' AND with_check='false'
       AND roles @> ARRAY['anon','authenticated']::name[]) <> 2
 THEN RAISE EXCEPTION 'Maintenance and moderation must remain enabled' USING ERRCODE='42501'; END IF;

 IF p_price IS NULL OR p_price NOT BETWEEN 1 AND 1000000 OR p_expected_revision IS NULL
 THEN RAISE EXCEPTION 'Invalid ticket price' USING ERRCODE='22023'; END IF;

 SELECT * INTO e FROM public.events WHERE id=p_event_id FOR UPDATE;
 IF NOT FOUND OR e.status NOT IN ('active','pending_review') OR e.free_registration_enabled
    OR e.event_date < (now() AT TIME ZONE 'Europe/Moscow')::date
 THEN RAISE EXCEPTION 'Event not eligible for paid pricing' USING ERRCODE='22023'; END IF;
 IF e.moderation_revision <> p_expected_revision
 THEN RAISE EXCEPTION 'Event changed; reload' USING ERRCODE='40001'; END IF;

 IF p_tier_id IS NULL THEN
   IF p_expected_price IS NOT NULL OR EXISTS (SELECT 1 FROM public.ticket_tiers WHERE event_id=e.id)
   THEN RAISE EXCEPTION 'Tier already exists; reload' USING ERRCODE='40001'; END IF;
   -- No availability is created: the future capacity remains zero.
   INSERT INTO public.ticket_tiers(event_id,name,price,capacity,sort_order,sold)
    VALUES (e.id,'Входной билет',p_price,0,0,0) RETURNING id INTO changed_id;
 ELSE
   SELECT * INTO t FROM public.ticket_tiers WHERE id=p_tier_id AND event_id=e.id FOR UPDATE;
   IF NOT FOUND OR t.price IS DISTINCT FROM p_expected_price
   THEN RAISE EXCEPTION 'Tier changed; reload' USING ERRCODE='40001'; END IF;
   -- Historical ticket/order references must not be re-priced.
   IF t.sold<>0 OR EXISTS (SELECT 1 FROM public.order_items WHERE tier_id=t.id)
   THEN RAISE EXCEPTION 'Tier has order history' USING ERRCODE='55000'; END IF;
   IF t.price=p_price THEN
     RETURN jsonb_build_object('id',t.id,'price',t.price,'revision',e.moderation_revision);
   END IF;
   UPDATE public.ticket_tiers SET price=p_price WHERE id=t.id RETURNING id INTO changed_id;
 END IF;
 -- Explicit admin action, not approval. The pending event stays pending.
 -- Increment revision to reject a moderation decision based on an old price.
 UPDATE public.events SET moderation_revision=e.moderation_revision+1 WHERE id=e.id;
 RETURN jsonb_build_object('id',changed_id,'price',p_price,'revision',e.moderation_revision+1);
END
$$;
REVOKE ALL ON FUNCTION jetuna_private.admin_set_ticket_price(uuid,uuid,integer,bigint,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION jetuna_private.admin_set_ticket_price(uuid,uuid,integer,bigint,integer) TO authenticated;

CREATE FUNCTION public.admin_set_ticket_price(
 p_event_id uuid, p_tier_id uuid, p_price integer,
 p_expected_revision bigint, p_expected_price integer
) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT jetuna_private.admin_set_ticket_price(p_event_id,p_tier_id,p_price,p_expected_revision,p_expected_price) $$;
REVOKE ALL ON FUNCTION public.admin_set_ticket_price(uuid,uuid,integer,bigint,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_ticket_price(uuid,uuid,integer,bigint,integer) TO authenticated;
COMMIT;
