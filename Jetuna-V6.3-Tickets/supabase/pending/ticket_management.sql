-- Apply only after admin_pro.sql. No changes to order grants or checkout.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.ticket_tiers
 ADD COLUMN archived boolean NOT NULL DEFAULT false,
 ADD COLUMN per_buyer integer CHECK(per_buyer BETWEEN 1 AND 1000),
 ADD COLUMN starts_at timestamptz,
 ADD COLUMN ends_at timestamptz,
 ADD CONSTRAINT tier_window CHECK(starts_at IS NULL OR ends_at IS NULL OR starts_at<ends_at);
-- Protect archived inventory even through older administrative RPCs.
CREATE FUNCTION jetuna_private.guard_hidden_tier() RETURNS trigger LANGUAGE plpgsql SET search_path=''
AS $$ BEGIN
 IF OLD.archived AND NEW.archived THEN RAISE object_not_in_prerequisite_state; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_hidden_tier BEFORE UPDATE ON public.ticket_tiers
 FOR EACH ROW EXECUTE FUNCTION jetuna_private.guard_hidden_tier();
CREATE POLICY tier_visible ON public.ticket_tiers AS RESTRICTIVE FOR SELECT TO anon,authenticated
 USING (NOT archived);

-- Archived tiers are available only in the verified administrator's inventory.
CREATE FUNCTION jetuna_private.ticket_inventory(op text,args jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 e public.events%ROWTYPE;
 t public.ticket_tiers%ROWTYPE;
 n text;
 q integer;
 cost integer;
 lim integer;
 first_at timestamptz;
 last_at timestamptz;
 actor_id uuid:=auth.uid();
BEGIN
 IF actor_id IS NULL OR (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2'
 OR (auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'false'
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=actor_id AND is_admin)
 THEN RAISE insufficient_privilege; END IF;
 IF op='list' THEN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
   'id',i.id,'name',i.name,'price',i.price,'capacity',i.capacity,'sold',i.sold,
   'archived',i.archived,'per_buyer',i.per_buyer,
   'start',to_char(i.starts_at AT TIME ZONE 'Europe/Moscow','YYYY-MM-DD"T"HH24:MI'),
   'end',to_char(i.ends_at AT TIME ZONE 'Europe/Moscow','YYYY-MM-DD"T"HH24:MI'),
   'locked',i.sold>0 OR EXISTS(SELECT 1 FROM public.order_items oi WHERE oi.tier_id=i.id)
  ) ORDER BY i.archived,i.sort_order,i.id) FROM public.ticket_tiers i
   JOIN public.events ev ON ev.id=i.event_id WHERE ev.id=(args->>'event')::uuid
   AND ev.status IN ('active','pending_review') AND NOT ev.free_registration_enabled),'[]'::jsonb);
 END IF;
 IF op IS NULL OR op NOT IN ('create','update','archive','restore')
 OR NOT EXISTS(SELECT 1 FROM public.jetuna_release_flags WHERE id AND moderation_enabled)
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename IN ('orders','order_items')
 AND permissive='RESTRICTIVE' AND cmd='INSERT' AND with_check='false'
 AND roles @> ARRAY['anon','authenticated']::name[])<>2 THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO e FROM public.events WHERE id=(args->>'event')::uuid FOR UPDATE;
 IF NOT FOUND OR e.status NOT IN ('active','pending_review') OR e.free_registration_enabled
 OR e.event_date<(now() AT TIME ZONE 'Europe/Moscow')::date
 OR e.moderation_revision IS DISTINCT FROM (args->>'revision')::bigint THEN RAISE serialization_failure; END IF;
 IF op<>'create' THEN
  SELECT * INTO t FROM public.ticket_tiers WHERE event_id=e.id AND id=(args->>'id')::uuid FOR UPDATE;
  IF NOT FOUND OR t.archived<>(op='restore') THEN RAISE serialization_failure; END IF;
  IF t.sold<>0 OR EXISTS(SELECT 1 FROM public.order_items WHERE tier_id=t.id)
  THEN RAISE object_not_in_prerequisite_state; END IF;
 END IF;
 IF op IN ('create','update') THEN
  n:=btrim(args->>'name'); q:=(args->>'capacity')::integer; cost:=(args->>'price')::integer;
  lim:=nullif(args->>'limit','')::integer;
  first_at:=nullif(args->>'start','')::timestamp AT TIME ZONE 'Europe/Moscow';
  last_at:=nullif(args->>'end','')::timestamp AT TIME ZONE 'Europe/Moscow';
  IF coalesce(length(n),0) NOT BETWEEN 1 AND 60 OR coalesce(q,-1) NOT BETWEEN 0 AND 1000000
   OR coalesce(cost,0) NOT BETWEEN 1 AND 1000000 OR lim NOT BETWEEN 1 AND 1000
   OR (q>0 AND lim>q) OR first_at>=last_at
   OR (first_at AT TIME ZONE 'Europe/Moscow')::date>e.event_date
   OR (last_at AT TIME ZONE 'Europe/Moscow')::date>e.event_date
   OR EXISTS(SELECT 1 FROM public.ticket_tiers i WHERE i.event_id=e.id AND i.id IS DISTINCT FROM t.id AND lower(btrim(i.name))=lower(n))
   THEN RAISE invalid_parameter_value; END IF;
  IF op='create' THEN
   INSERT INTO public.ticket_tiers(event_id,name,price,capacity,per_buyer,starts_at,ends_at,sort_order)
    SELECT e.id,n,cost,q,lim,first_at,last_at,coalesce(max(sort_order),-1)+1 FROM public.ticket_tiers WHERE event_id=e.id;
  ELSE
   UPDATE public.ticket_tiers SET name=n,price=cost,capacity=q,per_buyer=lim,starts_at=first_at,ends_at=last_at WHERE id=t.id;
  END IF;
 ELSE
  n:=t.name;
  UPDATE public.ticket_tiers SET archived=(op='archive') WHERE id=t.id;
 END IF;
 UPDATE public.events SET moderation_revision=moderation_revision+1 WHERE id=e.id;
 INSERT INTO jetuna_private.admin_changes(actor,action,target) VALUES(actor_id,op,e.title||' · '||n);
 RETURN jsonb_build_object('saved',true);
END $$;
CREATE FUNCTION public.ticket_inventory(op text,args jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT jetuna_private.ticket_inventory(op,args) $$;
REVOKE ALL ON FUNCTION public.ticket_inventory(text,jsonb),jetuna_private.ticket_inventory(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ticket_inventory(text,jsonb),jetuna_private.ticket_inventory(text,jsonb) TO authenticated;
COMMIT;
