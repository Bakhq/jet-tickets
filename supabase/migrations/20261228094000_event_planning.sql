begin;
alter table public.events
 add column publish_at timestamptz,
 add column scheduled boolean not null default false,
 add column price_requests jsonb not null default '[]' check(jsonb_typeof(price_requests)='array' and jsonb_array_length(price_requests)<=10),
 add constraint scheduled_draft_only check(not scheduled or (status='draft' and publish_at is not null));
create index scheduled_events_due on public.events(publish_at) where scheduled;
-- This trigger sorts after the existing moderation and tier-plan guards.
create function jetuna_private.review_publication() returns trigger
language plpgsql security definer set search_path='' as $$
declare item jsonb; target public.ticket_tiers%rowtype;
begin
 new.scheduled:=false;
 if exists(select from jsonb_array_elements(new.price_requests) r
   where jsonb_typeof(r)<>'object' or coalesce(r->>'id','') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   or coalesce(r->>'previous','') !~ '^[0-9]{1,9}$'
   or coalesce(r->>'price','') !~ '^([1-9][0-9]{0,5}|1000000)$')
   then raise invalid_parameter_value; end if;
 if new.publish_at is not null and (new.event_date is null or new.event_time is null or
   new.publish_at >= ((new.event_date+new.event_time) at time zone 'Europe/Moscow')) then
  raise invalid_parameter_value;
 end if;
 if tg_op='UPDATE' and old.status='pending_review' and new.status='active'
   and (new.publish_at is not null or new.price_requests<>'[]') then
  if (auth.jwt()->>'aal') is distinct from 'aal2' or (auth.jwt()->>'is_anonymous') is distinct from 'false'
    or not exists(select from public.profiles where id=auth.uid() and is_admin)
    or old.price_requests is distinct from new.price_requests or old.publish_at is distinct from new.publish_at
    then raise insufficient_privilege; end if;
  if new.publish_at is not null and ((new.event_date+new.event_time) at time zone 'Europe/Moscow')<=clock_timestamp()
   then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(new.price_requests) loop
   if new.free_registration_enabled or old.tier_plan<>'[]' or (item->>'price') is null
      or (item->>'price') !~ '^([1-9][0-9]{0,5}|1000000)$' then raise invalid_parameter_value; end if;
   select * into target from public.ticket_tiers where event_id=new.id and id=(item->>'id')::uuid and not archived for update;
   if not found or target.sold is distinct from 0 or target.price is distinct from (item->>'previous')::int
    or exists(select from public.order_items where tier_id=target.id)
    or exists(select from jetuna_private.held_units u join jetuna_private.ticket_holds h on h.id=u.hold_id
      where u.tier_id=target.id and h.expires>clock_timestamp()) then raise object_not_in_prerequisite_state; end if;
   update public.ticket_tiers set price=(item->>'price')::int where id=target.id;
  end loop;
  new.price_requests:='[]';
  if new.publish_at>clock_timestamp() then
   new.status:='draft';
   new.scheduled:=true;
  else
   new.publish_at:=null;
  end if;
 end if;
 return new;
end $$;
revoke all on function jetuna_private.review_publication() from public,anon,authenticated;
create trigger zz_review_publication before insert or update on public.events
 for each row execute function jetuna_private.review_publication();

create function jetuna_private.publish_due() returns integer
language plpgsql set search_path='' as $$
declare n int;
begin
 with due as (select id from public.events where scheduled and status='draft' and publish_at<=now()
  order by publish_at limit 100 for update skip locked)
 update public.events e set scheduled=false,publish_at=null,moderation_revision=moderation_revision+1,
 status=case when ((event_date+event_time) at time zone 'Europe/Moscow')>now() then 'active' else 'cancelled' end
 from due where e.id=due.id and e.scheduled and e.status='draft';
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function jetuna_private.publish_due() from public,anon,authenticated;
create or replace view public.organizer_event_summary with (security_invoker=true) as
 select e.id as event_id,e.organizer_id,e.title,e.event_date,e.status,
 coalesce(sum(t.sold),0)::integer sold,coalesce(sum(t.capacity),0)::integer capacity,
 coalesce(sum(t.sold::bigint*t.price),0)::integer revenue,e.scheduled,e.publish_at
 from public.events e left join public.ticket_tiers t on t.event_id=e.id group by e.id;
create extension if not exists pg_cron;
select cron.schedule('jetuna-publish-approved','* * * * *','select jetuna_private.publish_due()');
commit;
