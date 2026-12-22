BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.home_editorial (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 intro text NOT NULL DEFAULT '' CHECK (length(intro)<=140),
 featured uuid REFERENCES public.events(id) ON DELETE SET NULL,
 revision bigint NOT NULL DEFAULT 0
);
ALTER TABLE public.home_editorial ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.home_editorial FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.home_editorial TO anon,authenticated;
CREATE POLICY home_read ON public.home_editorial FOR SELECT TO anon,authenticated USING(true);
INSERT INTO public.home_editorial DEFAULT VALUES;
CREATE TABLE jetuna_private.admin_changes (
 seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor uuid NOT NULL, action text NOT NULL, target text NOT NULL,
 happened_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE jetuna_private.admin_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON jetuna_private.admin_changes FROM PUBLIC,anon,authenticated;

CREATE FUNCTION jetuna_private.admin_pro(op text, args jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
 caller uuid:=auth.uid();
 ev public.events%ROWTYPE;
 target_id uuid;
 label text;
 quantity integer;
 cost integer;
 featured_id uuid;
BEGIN
 IF caller IS NULL OR (auth.jwt()->>'aal') IS DISTINCT FROM 'aal2'
 OR (auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'false'
 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=caller AND is_admin)
 THEN RAISE insufficient_privilege; END IF;
 IF op='overview' THEN
  RETURN jsonb_build_object(
   'people',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',full_name,'role',role,'admin',is_admin) ORDER BY full_name,id) FROM public.profiles),'[]'::jsonb),
   'home',(SELECT to_jsonb(h) FROM public.home_editorial h WHERE id),
   'log',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY seq DESC) FROM
    (SELECT seq,action,target,happened_at,actor FROM jetuna_private.admin_changes ORDER BY seq DESC LIMIT 50)x),'[]'::jsonb));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.jetuna_release_flags WHERE id AND moderation_enabled)
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename IN ('orders','order_items')
 AND permissive='RESTRICTIVE' AND cmd='INSERT' AND with_check='false'
 AND roles @> ARRAY['anon','authenticated']::name[])<>2 THEN RAISE insufficient_privilege; END IF;
 IF op='role' THEN
  target_id:=(args->>'id')::uuid;
  IF coalesce(args->>'role','') NOT IN ('buyer','organizer') THEN RAISE invalid_parameter_value; END IF;
  UPDATE public.profiles SET role=args->>'role' WHERE id=target_id AND id<>caller AND NOT is_admin
    AND role=args->>'previous' AND role<>args->>'role' RETURNING full_name INTO label;
  IF NOT FOUND THEN RAISE serialization_failure; END IF;
  label:=coalesce(nullif(label,''),target_id::text)||' → '||(args->>'role');
 ELSIF op='home' THEN
  featured_id:=nullif(args->>'featured','')::uuid;
  IF featured_id IS NOT NULL THEN
   SELECT title INTO label FROM public.events WHERE id=featured_id AND status='active'
    AND event_date>=(now() AT TIME ZONE 'Europe/Moscow')::date FOR SHARE;
   IF NOT FOUND THEN RAISE invalid_parameter_value; END IF;
  END IF;
  UPDATE public.home_editorial SET intro=btrim(args->>'intro'),featured=featured_id,revision=revision+1
   WHERE id AND revision=(args->>'revision')::bigint;
  IF NOT FOUND THEN RAISE serialization_failure; END IF;
  label:=coalesce(label,'Главная');
 ELSIF op IN ('edit','tier','capacity') THEN
  SELECT * INTO ev FROM public.events WHERE id=(args->>'event')::uuid FOR UPDATE;
  IF NOT FOUND OR ev.status NOT IN ('active','pending_review') OR ev.event_date<(now() AT TIME ZONE 'Europe/Moscow')::date
   OR ev.moderation_revision IS DISTINCT FROM (args->>'revision')::bigint THEN RAISE serialization_failure; END IF;
  label:=ev.title;
  IF op='edit' THEN
   IF coalesce(length(btrim(args->>'title')),0) NOT BETWEEN 1 AND 160
    OR coalesce(length(btrim(args->>'city')),0) NOT BETWEEN 1 AND 100 THEN RAISE invalid_parameter_value; END IF;
   UPDATE public.home_editorial SET featured=NULL,revision=revision+1 WHERE featured=ev.id;
   UPDATE public.events SET title=btrim(args->>'title'),city=btrim(args->>'city'),status='pending_review',
    moderation_revision=moderation_revision+1 WHERE id=ev.id;
  ELSE
   quantity:=(args->>'capacity')::integer;
   IF ev.free_registration_enabled OR quantity IS NULL OR quantity NOT BETWEEN 0 AND 1000000 THEN RAISE invalid_parameter_value; END IF;
   IF op='tier' THEN
    cost:=(args->>'price')::integer;
    IF cost IS NULL OR cost NOT BETWEEN 1 AND 1000000 OR coalesce(length(btrim(args->>'name')),0) NOT BETWEEN 1 AND 60
     OR EXISTS(SELECT 1 FROM public.ticket_tiers WHERE event_id=ev.id AND lower(btrim(name))=lower(btrim(args->>'name')))
     THEN RAISE invalid_parameter_value; END IF;
    INSERT INTO public.ticket_tiers(event_id,name,price,capacity,sold,sort_order)
     SELECT ev.id,btrim(args->>'name'),cost,quantity,0,coalesce(max(sort_order),-1)+1 FROM public.ticket_tiers WHERE event_id=ev.id;
   ELSE
    UPDATE public.ticket_tiers t SET capacity=quantity WHERE t.id=(args->>'id')::uuid AND t.event_id=ev.id
     AND t.sold=0 AND NOT EXISTS(SELECT 1 FROM public.order_items i WHERE i.tier_id=t.id);
    IF NOT FOUND THEN RAISE object_not_in_prerequisite_state; END IF;
   END IF;
   UPDATE public.events SET moderation_revision=moderation_revision+1 WHERE id=ev.id;
  END IF;
 ELSE RAISE invalid_parameter_value; END IF;
 INSERT INTO jetuna_private.admin_changes(actor,action,target) VALUES(caller,op,label);
 RETURN jsonb_build_object('saved',true);
END $$;
CREATE FUNCTION public.admin_pro(op text,args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT jetuna_private.admin_pro(op,args) $$;
REVOKE ALL ON FUNCTION public.admin_pro(text,jsonb),jetuna_private.admin_pro(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_pro(text,jsonb),jetuna_private.admin_pro(text,jsonb) TO authenticated;
COMMIT;
