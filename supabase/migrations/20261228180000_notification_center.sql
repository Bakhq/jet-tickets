begin;
create table jetuna_private.published_schedule(
 event_id uuid primary key references public.events(id) on delete cascade,
 title text, schedule jsonb not null, previous jsonb, cancelled boolean not null default false,
 changed timestamptz, revision bigint not null default 0
);
alter table jetuna_private.published_schedule enable row level security;
revoke all on jetuna_private.published_schedule from public,anon,authenticated;

create function jetuna_private.schedule_info(e public.events) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('day',e.event_date,'time',to_char(e.event_time,'HH24:MI'),'city',e.city,'venue',e.venue,'address',e.address)
$$;
create function jetuna_private.capture_schedule() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='active' then
  insert into jetuna_private.published_schedule as s(event_id,title,schedule)
   values(new.id,new.title,jetuna_private.schedule_info(new))
  on conflict(event_id) do update set
   title=excluded.title,schedule=excluded.schedule,previous=s.schedule,
   changed=clock_timestamp(),revision=s.revision+1,cancelled=false
   where s.cancelled or s.schedule<>excluded.schedule or s.title is distinct from excluded.title;
 elsif new.status='cancelled' then
  update jetuna_private.published_schedule set cancelled=true,revision=revision+1,changed=clock_timestamp()
   where event_id=new.id and not cancelled;
 end if;
 return null;
end $$;
revoke all on function jetuna_private.schedule_info(public.events),jetuna_private.capture_schedule() from public,anon,authenticated;
create trigger capture_schedule after insert or update of status,title,event_date,event_time,city,venue,address on public.events
 for each row execute function jetuna_private.capture_schedule();
insert into jetuna_private.published_schedule(event_id,title,schedule)
 select id,title,jetuna_private.schedule_info(e) from public.events e where status='active' on conflict do nothing;

create function jetuna_private.notification_center() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 return (
 with interests as (
  select event_id,created_at from public.event_registrations where user_id=actor
  union all select event_id,created_at from public.event_favorites where user_id=actor
  union all select event_id,created_at from public.orders where user_id=actor and status='paid'
 ), watched as (
  select event_id,min(created_at) since from interests group by event_id
 ), matches as (
  select s.*,e.slug,e.status,w.since,(e.event_date+e.event_time) at time zone 'Europe/Moscow' starts
   from watched w join jetuna_private.published_schedule s using(event_id)
   join public.events e on e.id=w.event_id where e.status in ('active','cancelled')
 ), cards as materialized (
  select c.owner_id as code,p.display_name,jetuna_private.loyalty('card',jsonb_build_object('owner',c.owner_id)) info
   from jetuna_private.loyalty_cards c join public.organizer_public_profiles p on p.organizer_id=c.owner_id
   where c.buyer=actor and p.published
 )
 select jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object(
   'id',event_id,'title',title,'slug',case when not cancelled then slug end,'schedule',schedule,'revision',revision,
   'kind',case when changed>=since and changed>now()-interval '30 days' then
      case when cancelled then 'cancel' else 'change' end end,
   'previous',case when changed>=since and not cancelled then previous end,
   'hours',case when not cancelled and starts>now() and starts<=now()+interval '24 hours'
     then case when starts<=now()+interval '2 hours' then 2 else 24 end end) order by cancelled desc,starts)
   from matches where (changed>=since and changed>now()-interval '30 days') or
    (not cancelled and starts>now() and starts<=now()+interval '24 hours')),'[]'),
   'cards',coalesce((select jsonb_agg(jsonb_build_object('id',code,'title',display_name,'points',info->'points'))
    from cards where info ? 'points'),'[]'))
 );
end $$;
create function public.notification_center() returns jsonb language sql stable security invoker set search_path='' as $$
 select jetuna_private.notification_center()
$$;
revoke all on function public.notification_center(),jetuna_private.notification_center() from public,anon;
grant execute on function public.notification_center(),jetuna_private.notification_center() to authenticated;
commit;
