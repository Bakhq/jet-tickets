-- Synthetic regression tests. No requests to production or actual file uploads.
SET ROLE anon;
SELECT set_config('request.jwt.claims','{}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='event-covers')<>0 THEN RAISE EXCEPTION 'Anonymous listing'; END IF;
 IF (SELECT count(*) FROM public.events WHERE status='active')<1 THEN RAISE EXCEPTION 'Public events lost'; END IF;
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('event-covers','untrusted/test.jpg');
  RAISE EXCEPTION 'Anonymous upload allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

SET ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","aal":"aal1","is_anonymous":false}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='event-covers')<>0 THEN RAISE EXCEPTION 'Buyer listing'; END IF;
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('event-covers','10000000-0000-4000-8000-000000000003/own.jpg');
  RAISE EXCEPTION 'Buyer upload allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE public.profiles SET full_name='Synthetic name' WHERE id=auth.uid();
 IF (SELECT full_name FROM public.profiles WHERE id=auth.uid())<>'Synthetic name' THEN RAISE EXCEPTION 'Ordinary profile update broke'; END IF;
 BEGIN
  UPDATE public.profiles SET is_admin=true WHERE id=auth.uid();
  RAISE EXCEPTION 'Privilege escalation';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='other-bucket')<>1 THEN RAISE EXCEPTION 'Other bucket listing changed'; END IF;
 INSERT INTO storage.objects(bucket_id,name) VALUES ('other-bucket','new.png');
 DELETE FROM storage.objects WHERE bucket_id='other-bucket' AND name='new.png';
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":true}',false);
DO $$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='event-covers')<>0 THEN RAISE EXCEPTION 'Anonymous session listing'; END IF;
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('event-covers','10000000-0000-4000-8000-000000000002/anonymous.jpg');
  RAISE EXCEPTION 'Anonymous session upload';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","aal":"aal1","is_anonymous":false}',false);
DO $$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='event-covers')<>1 THEN RAISE EXCEPTION 'Organizer listing wrong'; END IF;
 INSERT INTO storage.objects(bucket_id,name) VALUES ('event-covers','10000000-0000-4000-8000-000000000002/new.jpg');
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('event-covers','10000000-0000-4000-8000-000000000004/cross.jpg');
  RAISE EXCEPTION 'Cross-account upload';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE storage.objects SET name='10000000-0000-4000-8000-000000000002/changed.jpg' WHERE bucket_id='event-covers';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'Cover update allowed'; END IF;
 DELETE FROM storage.objects WHERE bucket_id='event-covers';
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'Cover deletion allowed'; END IF;
END $$;
RESET ROLE;

DO $$
BEGIN
 IF (SELECT count(*) FROM storage.objects WHERE bucket_id='event-covers')<>3 THEN RAISE EXCEPTION 'Original covers not preserved'; END IF;
 IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='event-covers' AND public AND file_size_limit=5242880) THEN RAISE EXCEPTION 'Public bucket changed'; END IF;
 IF (SELECT count(*) FROM public.profiles)<>4 THEN RAISE EXCEPTION 'Profile data lost'; END IF;
 IF NOT (SELECT moderation_enabled FROM public.jetuna_release_flags WHERE id) THEN RAISE EXCEPTION 'Moderation flag changed'; END IF;
END $$;
SELECT 'PASS storage ownership, organizer-only uploads/listing, immutable covers, profile grants and existing data' AS result;
