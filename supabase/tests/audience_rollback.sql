-- Run after migration in an explicit outer transaction OR use the nested rollback for fixtures.
do $test$
declare a uuid; b uuid; eid uuid; rev bigint; n int;
begin
 select id into strict a from public.profiles where not is_admin limit 1;
 select id into strict b from public.profiles where id<>a and not is_admin limit 1;
 select id,moderation_revision into strict eid,rev from public.events where slug='bakhrom-kodir-kvartirnik-2027' and status='active';
 if not (select moderation_enabled from public.jetuna_release_flags where id) then raise exception 'Moderation disabled';end if;
 if (select count(*) from pg_policies where policyname in ('checkout_maintenance_block','checkout_items_maintenance_block') and with_check='false' and permissive='RESTRICTIVE')<>2 then raise exception 'Checkout not blocked';end if;
 if has_table_privilege('anon','public.artist_follows','select') or has_table_privilege('anon','public.event_notification_reads','select') then raise exception 'Guest can see private data';end if;
 begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated','is_anonymous',false)::text,true);
  set local role authenticated;
  insert into public.artist_follows(artist_slug) values('bakhrom-kodir');
  begin insert into public.artist_follows(artist_slug) values('bakhrom-kodir');raise exception 'Duplicate follow';exception when unique_violation then null;end;
  begin insert into public.artist_follows(user_id,artist_slug) values(b,'bakhrom-kodir');raise exception 'Forged owner';exception when insufficient_privilege then null;end;
  insert into public.event_notification_reads(event_id,revision) values(eid,rev);
  begin insert into public.event_notification_reads(event_id,revision) values(eid,rev+1);raise exception 'Accepted future revision';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated','is_anonymous',false)::text,true);
  select count(*) into n from public.artist_follows where user_id=a;if n<>0 then raise exception 'Other follows visible';end if;
  select count(*) into n from public.event_notification_reads where user_id=a;if n<>0 then raise exception 'Other reads visible';end if;
  delete from public.artist_follows where user_id=a;get diagnostics n=row_count;if n<>0 then raise exception 'Other follow deleted';end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated','is_anonymous',true)::text,true);
  select count(*) into n from public.artist_follows;if n<>0 then raise exception 'Anonymous auth sees follows';end if;
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated','is_anonymous',false)::text,true);
  delete from public.artist_follows where artist_slug='bakhrom-kodir';get diagnostics n=row_count;if n<>1 then raise exception 'Cannot unfollow';end if;
  reset role;
  raise exception using errcode='ZX561',message='Rollback fixtures';
 exception when sqlstate 'ZX561' then null;
 end;
end;
$test$;
select 'Audience RLS checks passed and fixtures rolled back' as result;
