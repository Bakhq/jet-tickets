-- V5.9 additive: no modification of events, payments, moderation or user accounts.
-- No webhook, scheduler or outbound network request is created by this migration.
create table jetuna_private.telegram_chats (
 chat_id bigint primary key check(chat_id>0), digest_enabled boolean not null default false,
 consent_at timestamptz not null default now(), digest_signature text not null default '', digest_day date
);
create table jetuna_private.telegram_reminders (
 chat_id bigint not null references jetuna_private.telegram_chats(chat_id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 created_at timestamptz not null default now(), claimed_at timestamptz,
 primary key(chat_id,event_id)
);
create index telegram_reminders_pending on jetuna_private.telegram_reminders(event_id,chat_id) where claimed_at is null;
create table jetuna_private.telegram_updates (update_id bigint primary key, received_at timestamptz not null default now());
create index telegram_updates_expiry on jetuna_private.telegram_updates(received_at);
alter table jetuna_private.telegram_chats enable row level security;
alter table jetuna_private.telegram_reminders enable row level security;
alter table jetuna_private.telegram_updates enable row level security;
revoke all on jetuna_private.telegram_chats,jetuna_private.telegram_reminders,jetuna_private.telegram_updates from public,anon,authenticated;
grant usage on schema jetuna_private to service_role;
grant select,insert,update,delete on jetuna_private.telegram_chats,jetuna_private.telegram_reminders,jetuna_private.telegram_updates to service_role;

-- All functions are invoker-only and granted exclusively to the server role.
create function jetuna_private.telegram_catalog(p_event uuid default null) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.event_date,x.event_time,x.id),'[]'::jsonb) from (
 select e.id,e.slug,e.title,e.city,e.venue,e.event_date,e.event_time,e.moderation_revision
 from public.events e
 where e.status='active' and (e.event_date+coalesce(e.event_time,time '00:00')) >= (now() at time zone 'Europe/Moscow')
   and (p_event is null or e.id=p_event)
 order by e.event_date,e.event_time,e.id limit 6
 ) x;
$$;
revoke all on function jetuna_private.telegram_catalog(uuid) from public,anon,authenticated;
grant execute on function jetuna_private.telegram_catalog(uuid) to service_role;

create function public.telegram_command(p_chat bigint,p_update bigint,p_command text,p_event uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare events jsonb; inserted bigint; enabled boolean; reminder_count integer;
begin
 if p_chat is null or p_chat<=0 or p_update is null or p_update<0 or p_command is null or p_command not in ('start','afisha','event','subscribe','remind','cancel','subscriptions','stop','forget','privacy','help') then raise exception 'Invalid command' using errcode='22023';end if;
 -- A single update is accepted once, even if Telegram retries a webhook.
 insert into jetuna_private.telegram_updates(update_id) values(p_update) on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 then return jsonb_build_object('status','duplicate');end if;
 perform pg_catalog.pg_advisory_xact_lock(p_chat);
 if p_command in ('stop','forget') then
  delete from jetuna_private.telegram_chats where chat_id=p_chat;
  return jsonb_build_object('status','stopped');
 elsif p_command='subscribe' then
  events:=jetuna_private.telegram_catalog(null);
  insert into jetuna_private.telegram_chats(chat_id,digest_enabled,digest_signature) values(p_chat,true,md5(events::text))
  on conflict(chat_id) do update set digest_enabled=true,consent_at=now(),digest_signature=case when jetuna_private.telegram_chats.digest_enabled then jetuna_private.telegram_chats.digest_signature else excluded.digest_signature end;
  return jsonb_build_object('status','subscribed','events',events);
 elsif p_command in ('remind','event') then
  if p_event is null then return jsonb_build_object('status','unavailable');end if;
  events:=jetuna_private.telegram_catalog(p_event);
  if jsonb_array_length(events)=0 then return jsonb_build_object('status','unavailable');end if;
  if p_command='event' then return jsonb_build_object('status','events','events',events);end if;
  if exists(select 1 from jetuna_private.telegram_reminders where chat_id=p_chat and event_id=p_event and claimed_at is not null) then return jsonb_build_object('status','already_sent');end if;
  select count(*) into reminder_count from jetuna_private.telegram_reminders where chat_id=p_chat;
  if reminder_count>=30 and not exists(select 1 from jetuna_private.telegram_reminders where chat_id=p_chat and event_id=p_event) then return jsonb_build_object('status','limit');end if;
  insert into jetuna_private.telegram_chats(chat_id) values(p_chat) on conflict do nothing;
  insert into jetuna_private.telegram_reminders(chat_id,event_id) values(p_chat,p_event) on conflict do nothing;
  return jsonb_build_object('status','reminded','events',events);
 elsif p_command='cancel' then
  delete from jetuna_private.telegram_reminders where chat_id=p_chat and event_id=p_event;
  delete from jetuna_private.telegram_chats c where c.chat_id=p_chat and not c.digest_enabled and not exists(select 1 from jetuna_private.telegram_reminders r where r.chat_id=c.chat_id);
  return jsonb_build_object('status','cancelled');
 elsif p_command='subscriptions' then
  select digest_enabled into enabled from jetuna_private.telegram_chats where chat_id=p_chat;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.event_date,x.id),'[]'::jsonb) into events from (
    select e.id,e.slug,e.title,e.city,e.venue,e.event_date,e.event_time from jetuna_private.telegram_reminders r join public.events e on e.id=r.event_id
    where r.chat_id=p_chat and r.claimed_at is null and e.status='active' and (e.event_date+coalesce(e.event_time,time '00:00'))>=(now() at time zone 'Europe/Moscow')
  ) x;
  return jsonb_build_object('status','subscriptions','digest',coalesce(enabled,false),'events',events);
 elsif p_command='afisha' then return jsonb_build_object('status','events','events',jetuna_private.telegram_catalog(null));
 else return jsonb_build_object('status',p_command);end if;
end $$;
revoke all on function public.telegram_command(bigint,bigint,text,uuid) from public,anon,authenticated;
grant execute on function public.telegram_command(bigint,bigint,text,uuid) to service_role;

-- Claim before sending: at-most-once delivery per reminder and changed digest/day.
-- No automatic re-send after network ambiguity; worker revalidates consent + publication.
create function public.telegram_claim(p_limit integer default 15) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare jobs jsonb:='[]'; item record; catalog jsonb; signature text; local_now timestamp:=(now() at time zone 'Europe/Moscow');
begin
 if p_limit is null or p_limit<1 or p_limit>20 then raise exception 'Invalid limit' using errcode='22023';end if;
 delete from jetuna_private.telegram_updates where received_at<now()-interval '7 days';
 delete from jetuna_private.telegram_reminders r using public.events e where r.event_id=e.id and e.event_date<local_now::date-1;
 delete from jetuna_private.telegram_chats c where not digest_enabled and not exists(select 1 from jetuna_private.telegram_reminders r where r.chat_id=c.chat_id);
 for item in select r.chat_id,r.event_id from jetuna_private.telegram_reminders r join public.events e on e.id=r.event_id
  where r.claimed_at is null and e.status='active' and e.event_date+coalesce(e.event_time,time '00:00') between local_now and local_now+interval '24 hours'
  order by e.event_date,e.event_time,r.chat_id limit p_limit for update of r skip locked
 loop
  update jetuna_private.telegram_reminders set claimed_at=now() where chat_id=item.chat_id and event_id=item.event_id;
  jobs:=jobs||jsonb_build_array(jsonb_build_object('chat_id',item.chat_id::text,'event_id',item.event_id,'kind','reminder'));
 end loop;
 if local_now::time>=time '10:00' and local_now::time<time '21:00' and jsonb_array_length(jobs)<p_limit then
  catalog:=jetuna_private.telegram_catalog(null);signature:=md5(catalog::text);
  for item in select c.chat_id from jetuna_private.telegram_chats c where c.digest_enabled and c.digest_signature<>signature and c.digest_day is distinct from local_now::date
   order by c.chat_id limit (p_limit-jsonb_array_length(jobs)) for update skip locked
  loop
   update jetuna_private.telegram_chats set digest_signature=signature,digest_day=local_now::date where chat_id=item.chat_id;
   if jsonb_array_length(catalog)>0 then jobs:=jobs||jsonb_build_array(jsonb_build_object('chat_id',item.chat_id::text,'kind','digest','signature',signature));end if;
  end loop;
 end if;
 return jobs;
end $$;
revoke all on function public.telegram_claim(integer) from public,anon,authenticated;
grant execute on function public.telegram_claim(integer) to service_role;

create function public.telegram_payload(p_chat bigint,p_kind text,p_event uuid default null,p_signature text default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare events jsonb;
begin
 if p_kind='reminder' and exists(select 1 from jetuna_private.telegram_reminders where chat_id=p_chat and event_id=p_event and claimed_at>now()-interval '5 minutes') then
  -- A reminder may have been cancelled or the event rescheduled after claim.
  if not exists(select 1 from public.events e where e.id=p_event and e.status='active' and e.event_date+coalesce(e.event_time,time '00:00') between (now() at time zone 'Europe/Moscow') and (now() at time zone 'Europe/Moscow')+interval '24 hours') then return null;end if;
  events:=jetuna_private.telegram_catalog(p_event);
 elsif p_kind='digest' and exists(select 1 from jetuna_private.telegram_chats where chat_id=p_chat and digest_enabled and digest_signature=p_signature and digest_day=(now() at time zone 'Europe/Moscow')::date) then
  events:=jetuna_private.telegram_catalog(null);
  if md5(events::text)<>p_signature then return null;end if;
 else return null;end if;
 if jsonb_array_length(events)=0 then return null;end if;
 return jsonb_build_object('events',events);
end $$;
revoke all on function public.telegram_payload(bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function public.telegram_payload(bigint,text,uuid,text) to service_role;

create function public.telegram_remove_blocked(p_chat bigint) returns void language sql security invoker set search_path='' as $$
 delete from jetuna_private.telegram_chats where chat_id=p_chat;
$$;
revoke all on function public.telegram_remove_blocked(bigint) from public,anon,authenticated;
grant execute on function public.telegram_remove_blocked(bigint) to service_role;
