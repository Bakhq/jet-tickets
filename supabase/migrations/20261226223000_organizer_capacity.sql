begin;
create function public.organizer_capacity(tier_id_arg uuid, previous_limit int, new_limit int)
returns text language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  ev public.events%rowtype;
  t public.ticket_tiers%rowtype;
begin
  if actor is null or auth.jwt()->>'is_anonymous' is distinct from 'false'
    or not exists(select from public.profiles where id=actor and role='organizer')
  then raise insufficient_privilege; end if;
  if new_limit is null or new_limit not between 1 and 1000000 then return 'invalid'; end if;
  select e.* into ev from public.events e join public.ticket_tiers i on e.id=i.event_id
    where i.id=tier_id_arg and not i.archived and e.organizer_id=actor
    and e.status in ('active','pending_review','draft','rejected') and not e.free_registration_enabled
    and e.event_date>=(now() at time zone 'Europe/Moscow')::date for update of e;
  if not found then return 'unavailable'; end if;
  select * into t from public.ticket_tiers where id=tier_id_arg and event_id=ev.id and not archived and price>0 for update;
  if not found or t.capacity is distinct from previous_limit then return 'stale'; end if;
  if t.sold<>0 or exists(select from public.order_items where tier_id=t.id) then return 'locked'; end if;
  if new_limit<coalesce(t.per_buyer,1) then return 'minimum'; end if;
  update public.ticket_tiers set capacity=new_limit where id=t.id;
  update public.events set moderation_revision=moderation_revision+1 where id=ev.id;
  return 'saved';
end $$;
revoke all on function public.organizer_capacity(uuid,int,int) from public,anon;
grant execute on function public.organizer_capacity(uuid,int,int) to authenticated;
commit;
