-- Disposable fixture only. No production writes or actual user credentials.
BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,1700,0,NULL);
   RAISE EXCEPTION 'anon price write allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","aal":"aal2","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,1700,0,NULL);
   RAISE EXCEPTION 'organizer price write allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal1","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,1700,0,NULL);
   RAISE EXCEPTION 'AAL1 price write allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":true}',true);
DO $$ BEGIN
 BEGIN PERFORM jetuna_private.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,1700,0,NULL);
   RAISE EXCEPTION 'anonymous account price write allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false}',true);
DO $$
DECLARE result jsonb; rev bigint; new_id uuid;
BEGIN
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,0,0,NULL);
   RAISE EXCEPTION 'zero price allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000012',NULL,1500,0,NULL);
   RAISE EXCEPTION 'free event price allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000013',NULL,1500,0,NULL);
   RAISE EXCEPTION 'past event price allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 result:=public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,1700,0,NULL);
 new_id:=(result->>'id')::uuid;
 IF result->>'price'<>'1700' OR NOT EXISTS(SELECT 1 FROM public.ticket_tiers WHERE id=new_id AND price=1700 AND capacity=0 AND sold=0)
 OR NOT EXISTS(SELECT 1 FROM public.events WHERE slug='price-pending' AND status='pending_review' AND moderation_revision=1)
 THEN RAISE EXCEPTION 'pending initial price incorrect'; END IF;
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',NULL,2000,1,NULL);
   RAISE EXCEPTION 'duplicate default tier created'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010',new_id,1800,0,1700);
   RAISE EXCEPTION 'stale revision write'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000010','50000000-0000-4000-8000-000000000011',1800,1,1500);
   RAISE EXCEPTION 'cross-event tier write'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 result:=public.admin_set_ticket_price('20000000-0000-4000-8000-000000000011','50000000-0000-4000-8000-000000000011',1900,0,1500);
 IF NOT EXISTS(SELECT 1 FROM public.ticket_tiers WHERE id='50000000-0000-4000-8000-000000000011' AND price=1900 AND capacity=100 AND sold=0)
 OR NOT EXISTS(SELECT 1 FROM public.events WHERE slug='price-active' AND status='active' AND moderation_revision=1)
 THEN RAISE EXCEPTION 'active tier update incorrect'; END IF;
 SELECT moderation_revision INTO rev FROM public.events WHERE slug='public-event';
 BEGIN PERFORM public.admin_set_ticket_price('20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',1800,rev,1500);
   RAISE EXCEPTION 'referenced tier repriced'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
 BEGIN UPDATE public.ticket_tiers SET price=1; RAISE EXCEPTION 'direct financial mutation allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.ticket_tiers WHERE event_id='20000000-0000-4000-8000-000000000010') THEN RAISE EXCEPTION 'pending tier public'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ticket_tiers WHERE event_id='20000000-0000-4000-8000-000000000011' AND price=1900) THEN RAISE EXCEPTION 'active price not public'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.orders)<>2 OR (SELECT count(*) FROM public.order_items)<>1
 OR EXISTS(SELECT 1 FROM public.order_items WHERE price<>1500)
 OR NOT EXISTS(SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled)
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename IN ('orders','order_items') AND permissive='RESTRICTIVE' AND cmd='INSERT' AND with_check='false')<>2
 THEN RAISE EXCEPTION 'financial/history/moderation invariant failed'; END IF;
END $$;
ROLLBACK;
