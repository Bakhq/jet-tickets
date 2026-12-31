-- Single owner-only manual check. Never expose a public checkout.
create table jetuna_private.owner_pass (
 singleton boolean primary key default true check(singleton),
 holder uuid not null, concert uuid not null, tier uuid not null,
 attempt uuid, destination text check(destination in ('sber','tbank')),
 issued uuid, started timestamptz
);
revoke all on jetuna_private.owner_pass from public,anon,authenticated;
alter table jetuna_private.owner_pass enable row level security;
insert into jetuna_private.owner_pass(holder,concert,tier)
select e.organizer_id,e.id,t.id from public.events e join public.profiles p on p.id=e.organizer_id
join public.ticket_tiers t on t.event_id=e.id
where e.slug='bakhrom-kodir-kvartirnik-2027' and p.is_admin and not t.archived and t.price=2000;
do $$ begin if not exists(select from jetuna_private.owner_pass) then raise exception 'missing owner';end if;end $$;
create function public.owner_pass_step(step text default 'read',dest text default null,attempt_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 x jetuna_private.owner_pass;
 ev public.events;
 tier_row public.ticket_tiers;
 order_key uuid;
begin
 if auth.uid() is null or auth.jwt()->>'aal' is distinct from 'aal2'
 or not exists(select from public.profiles where id=auth.uid() and is_admin)
 then raise insufficient_privilege;end if;
 select * into strict x from jetuna_private.owner_pass where holder=auth.uid() for update;
 select * into strict ev from public.events where id=x.concert and organizer_id=x.holder for update;
 if x.issued is null then
   select * into strict tier_row from public.ticket_tiers where id=x.tier and event_id=x.concert and not archived and price=2000
    and capacity=40 and sold=0 and starts_at is null and ends_at is null for update;
   if ev.status is distinct from 'active' or ev.holds_enabled is not false or ev.free_registration_enabled is not false
    or ev.seat_columns<>0 or ev.event_date<>date '2027-05-02' or now()>=timestamptz '2027-05-02 18:00+03'
    then raise exception 'unavailable';end if;
   if step='prepare' and dest in ('sber','tbank') and x.attempt is null then
     update jetuna_private.owner_pass set attempt=gen_random_uuid(),destination=dest,started=now() returning * into x;
   elsif step='cancel' and attempt_id=x.attempt then
     update jetuna_private.owner_pass set attempt=null,destination=null,started=null returning * into x;
   elsif step='received' and attempt_id=x.attempt and dest=x.destination then
     insert into public.orders(user_id,event_id,buyer_name,buyer_email,subtotal,fee,total,status,payment_provider)
       values(x.holder,x.concert,'Владелец · самоперевод',(select email from public.profiles where id=x.holder),2000,0,2000,'pending','owner_self_transfer')
       returning id into order_key;
     insert into public.order_items(order_id,tier_id,tier_name,price,qty)
       values(order_key,x.tier,tier_row.name,2000,1);
     perform public.mark_order_paid(order_key,'manual-owner-check');
     if not exists(select from public.orders where id=order_key and status='paid')
      or not exists(select from public.ticket_tiers where id=x.tier and sold=1) then raise exception 'issue failed'; end if;
     update jetuna_private.owner_pass set issued=order_key returning * into x;
   elsif step is distinct from 'read' then raise exception 'refresh';end if;
 end if;
 return jsonb_build_object('attempt',x.attempt,'dest',x.destination,'issued',x.issued is not null,
 'number',(select order_number from public.orders where id=x.issued));
end $$;
revoke all on function public.owner_pass_step(text,text,uuid) from public,anon;
grant execute on function public.owner_pass_step(text,text,uuid) to authenticated;