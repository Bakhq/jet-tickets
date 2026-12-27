begin;
alter table public.events add column tier_plan jsonb not null default '[]'
  check (jsonb_typeof(tier_plan)='array' and jsonb_array_length(tier_plan)<=10
         and (tier_plan='[]' or (status <> 'active' and not free_registration_enabled)));

create function jetuna_private.validate_tier_plan() returns trigger
language plpgsql set search_path='' as $$
declare
  r jsonb;
  names text[] := '{}';
  deadline timestamp := new.event_date + new.event_time;
begin
  if new.tier_plan='[]' then return new; end if;
  if deadline is null or jsonb_array_length(new.tier_plan)>10 then raise invalid_parameter_value; end if;
  for r in select value from jsonb_array_elements(new.tier_plan) loop
    if jsonb_typeof(r)<>'object' or not (r ?& array['name','price','capacity','start','end'])
       or r-array['name','price','capacity','start','end'] <> '{}'
       or exists(select from jsonb_each(r) where jsonb_typeof(value)<>'string')
       or length(btrim(r->>'name')) not between 1 and 60
       or lower(btrim(r->>'name'))=any(names)
       or (r->>'price') !~ '^([1-9][0-9]{0,5}|1000000)$'
       or (r->>'capacity') !~ '^([1-9][0-9]{0,5}|1000000)$'
       or exists(select from jsonb_each_text(r) where key in ('start','end') and value<>''
         and value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]$')
       or nullif(r->>'start','')::timestamp >= deadline
       or nullif(r->>'end','')::timestamp > deadline
       or nullif(r->>'start','')::timestamp >= nullif(r->>'end','')::timestamp
    then raise invalid_parameter_value; end if;
    names:=array_append(names,lower(btrim(r->>'name')));
  end loop;
  return new;
end $$;
revoke all on function jetuna_private.validate_tier_plan() from public,anon,authenticated;
create trigger validate_tier_plan before insert or update on public.events
  for each row execute function jetuna_private.validate_tier_plan();

-- Only the reviewed version may be published. Reuse inventory checks and audit logging.
create function jetuna_private.approve_tier_plan(event_arg uuid, revision_arg bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  e public.events%rowtype;
  r jsonb;
begin
  if (auth.jwt()->>'aal') is distinct from 'aal2'
     or (auth.jwt()->>'is_anonymous') is distinct from 'false'
     or not exists(select from public.profiles where id=auth.uid() and is_admin)
  then raise insufficient_privilege; end if;
  select * into e from public.events where id=event_arg for update;
  if not found or e.status is distinct from 'pending_review' or e.free_registration_enabled
     or e.moderation_revision is distinct from revision_arg or e.tier_plan='[]'
     or exists(select from public.ticket_tiers where event_id=e.id)
  then raise serialization_failure; end if;
  for r in select value from jsonb_array_elements(e.tier_plan) loop
    perform jetuna_private.ticket_inventory('create',r||jsonb_build_object('event',e.id,'revision',e.moderation_revision));
    e.moderation_revision:=e.moderation_revision+1;
  end loop;
  update public.events set status='active',moderation_note='',tier_plan='[]',
    moderation_revision=moderation_revision+1
    where id=e.id and status='pending_review' and moderation_revision=e.moderation_revision;
  if not found then raise serialization_failure; end if;
  return true;
end $$;

create function public.approve_tier_plan(event_arg uuid,revision_arg bigint)
returns boolean language sql security invoker set search_path='' as $$
  select jetuna_private.approve_tier_plan(event_arg,revision_arg)
$$;
revoke all on function public.approve_tier_plan(uuid,bigint),jetuna_private.approve_tier_plan(uuid,bigint) from public,anon;
grant execute on function public.approve_tier_plan(uuid,bigint),jetuna_private.approve_tier_plan(uuid,bigint) to authenticated;
commit;
