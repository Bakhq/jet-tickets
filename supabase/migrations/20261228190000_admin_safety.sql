begin;
create table jetuna_private.event_reports(
 id uuid primary key default gen_random_uuid(),
 reporter uuid references public.profiles(id) on delete set null,
 event_id uuid references public.events(id) on delete set null,
 title text not null, category text not null check(category in ('details','spam','fraud','other')),
 body text not null check(length(body) between 10 and 1000),
 state text not null default 'open' check(state in ('open','review','resolved','dismissed')),
 created_at timestamptz not null default now(), decision text
);
create unique index report_once on jetuna_private.event_reports(reporter,event_id) where state in ('open','review');
create index report_recent on jetuna_private.event_reports(reporter,created_at);
create index report_queue on jetuna_private.event_reports(state,created_at);
alter table jetuna_private.event_reports enable row level security;
revoke all on jetuna_private.event_reports from public,anon,authenticated;

create function jetuna_private.admin_safety(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 item jetuna_private.event_reports%rowtype;
 next_state text:=args->>'state';
 reason text:=btrim(args->>'reason');
 ev uuid;
 heading text;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 if op='report' then
  perform 1 from public.profiles where id=actor for update;
  if not found then raise insufficient_privilege; end if;
  ev:=(args->>'event')::uuid;
  select title into heading from public.events where id=ev and status='active' and organizer_id<>actor;
  if not found then raise insufficient_privilege; end if;
  if exists(select from jetuna_private.event_reports where reporter=actor and event_id=ev and state in ('open','review'))
    then return '{"duplicate":true}'; end if;
  if (select count(*) from jetuna_private.event_reports where reporter=actor and created_at>now()-interval '24 hours')>=5
    then return '{"limited":true}'; end if;
  insert into jetuna_private.event_reports(reporter,event_id,title,category,body)
   values(actor,ev,heading,args->>'category',btrim(args->>'body'));
  return '{"saved":true}';
 end if;
 if (auth.jwt()->>'aal') is distinct from 'aal2' or not exists(select from public.profiles where id=actor and is_admin)
 then raise insufficient_privilege; end if;
 if op='decide' then
  select * into item from jetuna_private.event_reports where id=(args->>'id')::uuid for update;
  if not found or item.state is distinct from args->>'previous' then raise serialization_failure; end if;
  if item.reporter=actor or exists(select from public.events where id=item.event_id and organizer_id=actor)
   then raise insufficient_privilege; end if;
  if next_state is null or not ((item.state='open' and next_state='review') or
   (item.state='review' and next_state in ('resolved','dismissed') and coalesce(length(reason),0) between 5 and 500))
   then raise invalid_parameter_value; end if;
  update jetuna_private.event_reports set state=next_state,decision=case when next_state<>'review' then reason end where id=item.id;
  insert into jetuna_private.admin_changes(actor,action,target) values(actor,'report_'||next_state,item.id::text);
  return '{"saved":true}';
 elsif op='queue' then
  if next_state is null or next_state not in ('open','review','resolved','dismissed') then raise invalid_parameter_value; end if;
  return jsonb_build_object('counts',(select jsonb_object_agg(state,n) from (select state,count(*) n from jetuna_private.event_reports group by state) x),
   'rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select r.id,r.title,r.category,r.body,r.created_at,r.decision,r.state,
     coalesce(r.reporter=actor,false) or coalesce(e.organizer_id=actor,false) as conflict,
     case when e.status='active' then e.slug end slug
    from jetuna_private.event_reports r left join public.events e on e.id=r.event_id where r.state=next_state
    order by r.created_at desc,r.id limit 25 offset greatest(0,(args->>'page')::int)*25
   ) x),'[]'));
 elsif op='health' then
  return jsonb_build_object('time',now(),
   'moderation',exists(select from public.jetuna_release_flags where id and moderation_enabled),
   'orders',(select count(*)=2 from pg_policies where schemaname='public' and tablename in ('orders','order_items')
    and permissive='RESTRICTIVE' and cmd='INSERT' and with_check='false' and roles @> array['anon','authenticated']::name[]),
   'scheduler',exists(select from cron.job j join cron.job_run_details d using(jobid) where jobname='jetuna-publish-approved'
    and active and d.status='succeeded' and d.end_time>now()-interval '5 minutes'),
   'late',(select count(*) from public.events where scheduled and publish_at<now()-interval '2 minutes'),
   'rls',(select count(*)=5 and bool_and(relrowsecurity) from pg_class where relnamespace='public'::regnamespace and relname in ('profiles','orders','order_items','events','ticket_tiers')),
   'reports',(select count(*) from jetuna_private.event_reports where state in ('open','review')),
   'scheduled',(select count(*) from public.events where scheduled),
   'organizers',(select count(*) from public.profiles where role='organizer'),
   'users',(select count(*) from public.profiles));
 end if;
 raise invalid_parameter_value;
end $$;
create function public.admin_safety(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select jetuna_private.admin_safety(op,args)
$$;
create function jetuna_private.audit_event_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='pending_review' and (new.status in ('active','rejected') or new.scheduled)
   and (auth.jwt()->>'aal')='aal2' and exists(select from public.profiles where id=auth.uid() and is_admin) then
  insert into jetuna_private.admin_changes(actor,action,target)
   values(auth.uid(),case when new.scheduled then 'scheduled' when new.status='active' then 'approved' else 'rejected' end,new.id::text);
 end if;
 return null;
end $$;
revoke all on function jetuna_private.audit_event_review(),jetuna_private.admin_safety(text,jsonb),public.admin_safety(text,jsonb) from public,anon,authenticated;
grant execute on function jetuna_private.admin_safety(text,jsonb),public.admin_safety(text,jsonb) to authenticated;
create trigger audit_event_review after update of status on public.events for each row execute function jetuna_private.audit_event_review();
commit;
