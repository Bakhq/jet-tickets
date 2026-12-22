BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal1","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.admin_pro('overview','{}'); RAISE EXCEPTION 'AAL1 allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","aal":"aal2","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.admin_pro('overview','{}'); RAISE EXCEPTION 'organizer allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false}',true);
DO $$ DECLARE
 c jsonb:='{"event":"20000000-0000-4000-8000-000000000011","revision":0,"name":"VIP","price":2500,"capacity":20}';
 t uuid;
BEGIN
 PERFORM public.admin_pro('tier',c);
 SELECT id INTO STRICT t FROM public.ticket_tiers WHERE name='VIP' AND price=2500 AND capacity=20;
 BEGIN PERFORM public.admin_pro('tier',c); RAISE EXCEPTION 'stale price'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 PERFORM public.admin_pro('capacity',c||jsonb_build_object('id',t,'revision',1,'capacity',30));
 IF NOT EXISTS(SELECT 1 FROM public.ticket_tiers WHERE id=t AND capacity=30 AND sold=0) THEN RAISE EXCEPTION 'capacity'; END IF;
 PERFORM public.admin_pro('home',jsonb_build_object('intro','Test','featured',c->>'event','revision',0));
 PERFORM public.admin_pro('edit',c||'{"revision":2,"title":"Edited","city":"Москва"}'::jsonb);
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE title='Edited' AND status='pending_review' AND moderation_revision=3)
 OR EXISTS(SELECT 1 FROM public.home_editorial WHERE featured IS NOT NULL) THEN RAISE EXCEPTION 'moderation'; END IF;
 BEGIN PERFORM public.admin_pro('role','{"id":"10000000-0000-4000-8000-000000000001","previous":"buyer","role":"organizer"}'); RAISE EXCEPTION 'self edit'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 PERFORM public.admin_pro('role','{"id":"10000000-0000-4000-8000-000000000003","previous":"buyer","role":"organizer"}');
 IF jsonb_array_length(public.admin_pro('overview','{}')->'log')<>5 THEN RAISE EXCEPTION 'log'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF has_function_privilege('anon','public.admin_pro(text,jsonb)','EXECUTE') OR has_table_privilege('anon','public.home_editorial','UPDATE')
 OR NOT EXISTS(SELECT 1 FROM public.home_editorial WHERE intro='Test') THEN RAISE EXCEPTION 'public scope'; END IF;
END $$;
ROLLBACK;
