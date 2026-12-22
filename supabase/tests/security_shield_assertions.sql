-- Run only against the synthetic fixture after both migrations.
SET ROLE anon;
SELECT set_config('request.jwt.claims','{}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM public.events) <> 1 THEN RAISE EXCEPTION 'anon event visibility'; END IF;
 IF (SELECT count(*) FROM public.ticket_tiers) <> 1 THEN RAISE EXCEPTION 'anon tier visibility'; END IF;
 IF has_table_privilege(current_user,'public.orders','SELECT') OR has_table_privilege(current_user,'public.order_items','SELECT') THEN RAISE EXCEPTION 'anon financial access'; END IF;
END $$;
RESET ROLE;

SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM public.orders) <> 1 OR (SELECT count(*) FROM public.order_items) <> 1 THEN RAISE EXCEPTION 'buyer order read'; END IF;
 IF (SELECT count(*) FROM public.events) <> 1 THEN RAISE EXCEPTION 'buyer unpublished visibility'; END IF;
 BEGIN
   INSERT INTO public.orders VALUES ('30000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001');
   RAISE EXCEPTION 'Unauthorized sale allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false}',false);
DO $$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM public.orders) <> 2 THEN RAISE EXCEPTION 'organizer financial read'; END IF;
 IF (SELECT count(*) FROM public.events) <> 3 THEN RAISE EXCEPTION 'organizer event visibility'; END IF;
 UPDATE public.events SET title='Edited by organizer' WHERE slug='draft-event';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'organizer draft edit'; END IF;
 BEGIN
   UPDATE public.ticket_tiers SET sold=10;
   RAISE EXCEPTION 'Unauthorized tier edit allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
   UPDATE public.events SET status='active' WHERE slug='pending-event';
   RAISE EXCEPTION 'Organizer bypassed moderation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM jetuna_private.workspace_analytics(30,false);
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal1","is_anonymous":false}',false);
DO $$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM public.events) <> 1 OR (SELECT count(*) FROM public.artists) <> 1 OR (SELECT count(*) FROM public.organizer_review_requests)<>0 THEN RAISE EXCEPTION 'AAL1 admin visibility'; END IF;
 UPDATE public.events SET status='active' WHERE slug='pending-event';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'AAL1 admin publication'; END IF;
 UPDATE public.artists SET published=true WHERE slug='private-artist';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'AAL1 artist publication'; END IF;
 BEGIN PERFORM public.admin_platform_stats(); RAISE EXCEPTION 'AAL1 admin RPC allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM jetuna_private.workspace_analytics(30,true); RAISE EXCEPTION 'AAL1 analytics allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":false}',false);
DO $$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM public.events) <> 3 OR (SELECT count(*) FROM public.artists) <> 2 THEN RAISE EXCEPTION 'AAL2 admin visibility'; END IF;
 UPDATE public.events SET status='active' WHERE slug='pending-event';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'AAL2 moderation should succeed'; END IF;
 UPDATE public.organizer_review_requests SET status='approved' WHERE status='pending';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'AAL2 organizer review failed'; END IF;
 UPDATE public.artists SET published=true WHERE slug='private-artist';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'AAL2 artist publication failed'; END IF;
 PERFORM public.admin_platform_stats();
 PERFORM jetuna_private.workspace_analytics(30,true);
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","aal":"aal2","is_anonymous":true}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM public.events WHERE slug='draft-event') <> 0 THEN RAISE EXCEPTION 'anonymous account admin access'; END IF;
 BEGIN PERFORM public.admin_platform_stats(); RAISE EXCEPTION 'anonymous account admin RPC'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$
BEGIN
 IF (SELECT count(*) FROM public.orders)<>2 OR (SELECT count(*) FROM public.order_items)<>1 OR (SELECT count(*) FROM public.ticket_tiers)<>2 OR EXISTS(SELECT 1 FROM public.ticket_tiers WHERE sold<>0) THEN RAISE EXCEPTION 'financial records changed'; END IF;
 IF NOT (SELECT moderation_enabled FROM public.jetuna_release_flags WHERE id) THEN RAISE EXCEPTION 'moderation flag changed'; END IF;
END $$;
SELECT 'PASS maintenance privileges, owner/organizer reads, MFA RLS/RPC/trigger, moderation preserved' AS result;
