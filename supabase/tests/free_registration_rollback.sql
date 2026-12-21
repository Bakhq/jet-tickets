-- Integration test for an existing project with >= 3 auth users and >= 1
-- profile. All temporary event and registration rows roll back in the inner
-- subtransaction. No user records are created, edited or displayed.
do $test$
declare
  owner_id uuid;
  participant uuid;
  outsider uuid;
  open_id uuid := gen_random_uuid();
  closed_id uuid := gen_random_uuid();
  past_id uuid := gen_random_uuid();
  draft_id uuid := gen_random_uuid();
  n integer;
  event_id_to_test uuid;
begin
  select p.id into strict owner_id from public.profiles p join auth.users u on u.id=p.id limit 1;
  select id into strict participant from auth.users where id<>owner_id limit 1;
  select id into strict outsider from auth.users where id not in(owner_id,participant) limit 1;
  if has_table_privilege('anon','public.event_registrations','select')
    or has_any_column_privilege('anon','public.event_registrations','insert')
    or has_column_privilege('authenticated','public.event_registrations','user_id','insert')
    or has_table_privilege('authenticated','public.event_registrations','update') then
    raise exception 'Unexpected registration grants';
  end if;
  begin
    insert into public.events(id,slug,organizer_id,title,category,event_date,event_time,city,venue,age_rating,status,free_registration_enabled)
    select x.id, 'v52-rollback-'||x.id,owner_id,'Temporary integration test','Концерт',
      (now() at time zone 'Europe/Moscow')::date+x.days,'19:00','Москва','Test','12+',x.status,x.enabled
    from (values (open_id,1,'active',true),(closed_id,1,'active',false),(past_id,-1,'active',true),(draft_id,1,'draft',true)) x(id,days,status,enabled);

    perform set_config('request.jwt.claim.sub',participant::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',participant,'role','authenticated','is_anonymous',false)::text,true);
    set local role authenticated;
    insert into public.event_registrations(event_id) values(open_id);
    select count(*) into n from public.event_registrations where event_id=open_id and user_id=participant;
    if n<>1 then raise exception 'Own registration not visible'; end if;
    begin
      insert into public.event_registrations(event_id) values(open_id);
      raise exception 'Duplicate accepted';
    exception when unique_violation then null; end;
    foreach event_id_to_test in array array[closed_id,past_id,draft_id] loop
      begin
        insert into public.event_registrations(event_id) values(event_id_to_test);
        raise exception 'Closed/past/draft event accepted';
      exception when insufficient_privilege then null; end;
    end loop;
    perform set_config('request.jwt.claim.sub',outsider::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',outsider,'role','authenticated','is_anonymous',false)::text,true);
    select count(*) into n from public.event_registrations where event_id=open_id;
    if n<>0 then raise exception 'Outsider can read'; end if;
    delete from public.event_registrations where event_id=open_id;
    get diagnostics n = row_count;
    if n<>0 then raise exception 'Outsider can cancel'; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',outsider,'role','authenticated','is_anonymous',true)::text,true);
    begin
      insert into public.event_registrations(event_id) values(open_id);
      raise exception 'Anonymous auth user accepted';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',owner_id::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',owner_id,'role','authenticated','is_anonymous',false)::text,true);
    select count(*) into n from public.event_registrations where event_id=open_id;
    if n<>1 then raise exception 'Organizer count inaccessible'; end if;
    delete from public.event_registrations where event_id=open_id;
    get diagnostics n = row_count;
    if n<>0 then raise exception 'Organizer can cancel participant'; end if;
    perform set_config('request.jwt.claim.sub',participant::text,true);
    perform set_config('request.jwt.claims',json_build_object('sub',participant,'role','authenticated','is_anonymous',false)::text,true);
    delete from public.event_registrations where event_id=open_id and user_id=participant;
    get diagnostics n = row_count;
    if n<>1 then raise exception 'Owner cannot cancel'; end if;
    reset role;
    raise exception using errcode='ZX521',message='Rollback integration fixtures';
  exception when sqlstate 'ZX521' then
    raise notice 'V5.2 registration integration checks passed; all fixtures rolled back.';
  end;
end;
$test$;
select 'registration RLS checks passed; fixtures rolled back' as result;
