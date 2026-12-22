BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal1","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.ticket_inventory('list','{}'); RAISE EXCEPTION 'AAL1 allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false}',true);
DO $$ DECLARE
 c jsonb:='{"event":"20000000-0000-4000-8000-000000000011","revision":0,"name":"VIP","price":2500,"capacity":20,"limit":2,"start":"2099-04-02T18:00","end":"2099-05-01T18:00"}';
 t uuid;
BEGIN
 BEGIN PERFORM public.ticket_inventory('create',c||'{"limit":30}'); RAISE EXCEPTION 'limit'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.ticket_inventory('create',c||'{"end":"2099-04-01T18:00"}'); RAISE EXCEPTION 'window'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM public.ticket_inventory('create',c);
 SELECT id INTO STRICT t FROM public.ticket_tiers WHERE name='VIP' AND price=2500 AND per_buyer=2;
 BEGIN PERFORM public.ticket_inventory('create',c); RAISE EXCEPTION 'stale'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 c:=c||jsonb_build_object('id',t,'revision',1,'name','Premium');
 PERFORM public.ticket_inventory('update',c);
 PERFORM public.ticket_inventory('archive',c||'{"revision":2}');
 IF EXISTS(SELECT 1 FROM public.ticket_tiers WHERE id=t) OR NOT public.ticket_inventory('list',c) @> '[{"archived":true,"name":"Premium","start":"2099-04-02T18:00"}]' THEN RAISE EXCEPTION 'archive'; END IF;
 BEGIN PERFORM public.admin_set_ticket_price((c->>'event')::uuid,t,100,3,2500); RAISE EXCEPTION 'legacy'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
 PERFORM public.ticket_inventory('restore',c||'{"revision":3}');
 IF NOT EXISTS(SELECT 1 FROM public.ticket_tiers WHERE id=t AND price=2500 AND sold=0) THEN RAISE EXCEPTION 'restore'; END IF;
 BEGIN PERFORM public.ticket_inventory('archive','{"event":"20000000-0000-4000-8000-000000000001","id":"50000000-0000-4000-8000-000000000001","revision":0}'); RAISE EXCEPTION 'history'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF has_function_privilege('anon','public.ticket_inventory(text,jsonb)','EXECUTE') OR has_table_privilege('anon','public.ticket_tiers','UPDATE') THEN RAISE EXCEPTION 'anonymous permissions'; END IF;
END $$;
ROLLBACK;
