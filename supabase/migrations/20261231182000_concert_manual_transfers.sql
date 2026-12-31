create table jetuna_private.concert_transfer_config (
 singleton boolean primary key default true check(singleton),
 phone text check(phone ~ '^7[0-9]{10}$'), enabled boolean not null default false
);
insert into jetuna_private.concert_transfer_config default values;
create table jetuna_private.concert_transfer (
 id uuid primary key default gen_random_uuid(),
 code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 buyer uuid not null, bank text not null check(bank in ('sber','tbank')),
 stage text not null default 'held' check(stage in ('held','sent','paid','expired','cancelled','declined')),
 created timestamptz not null default clock_timestamp(), deadline timestamptz not null default clock_timestamp()+interval '15 minutes',
 sent_at timestamptz, issued uuid unique, bank_ref text unique
);
create unique index concert_one_open on jetuna_private.concert_transfer(buyer) where stage in ('held','sent');
alter table jetuna_private.concert_transfer enable row level security;
alter table jetuna_private.concert_transfer_config enable row level security;
revoke all on jetuna_private.concert_transfer,jetuna_private.concert_transfer_config from public,anon,authenticated;
-- Retire the separate one-off owner flow so all reservations share the same inventory.
revoke execute on function public.owner_pass_step(text,text,uuid) from public,anon,authenticated;
create function public.concert_transfer_step(op text default 'read', request_id uuid default null, value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); cfg jetuna_private.concert_transfer_config;
 x jetuna_private.owner_pass; ev public.events; tr public.ticket_tiers;
 r jetuna_private.concert_transfer; admin_ok boolean; ok boolean; available int; oid_new uuid;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise insufficient_privilege;end if;
 select * into strict x from jetuna_private.owner_pass for update;
 select * into strict cfg from jetuna_private.concert_transfer_config for update;
 select * into strict ev from public.events where id=x.concert for update;
 select * into strict tr from public.ticket_tiers where id=x.tier and event_id=ev.id for update;
 admin_ok:=u=x.holder and ev.organizer_id=u and coalesce(auth.jwt()->>'aal'='aal2',false)
 and exists(select from public.profiles where id=u and is_admin);
 ok:=coalesce(ev.status='active' and ev.organizer_id=x.holder and ev.slug='bakhrom-kodir-kvartirnik-2027'
 and ev.event_date=date '2027-05-02' and ev.event_time='18:00' and clock_timestamp()<'2027-05-02 18:00+03'::timestamptz
 and not ev.free_registration_enabled and not ev.holds_enabled and ev.seat_columns=0 and not tr.archived
 and tr.price=2000 and tr.capacity=40 and tr.per_buyer is null and tr.starts_at is null and tr.ends_at is null,false);
 update jetuna_private.concert_transfer set stage='expired' where stage='held' and deadline<=clock_timestamp();
 select tr.capacity-tr.sold-count(*) into available from jetuna_private.concert_transfer where stage in ('held','sent');
 if op='reserve' then
   if not ok or not cfg.enabled or cfg.phone is null or available<1 then raise exception 'unavailable';end if;
   if not exists(select from public.profiles where id=u and email is not null) then raise exception 'profile';end if;
   if (select count(*) from jetuna_private.concert_transfer where buyer=u and created>now()-interval '1 hour')>=6 then raise exception 'limit';end if;
   insert into jetuna_private.concert_transfer(buyer,bank) values(u,value);
 elsif op in ('sent','cancel') then
   update jetuna_private.concert_transfer set stage=case when op='sent' then 'sent' else 'cancelled' end,
    sent_at=case when op='sent' then clock_timestamp() end
    where id=request_id and buyer=u and stage='held' and deadline>clock_timestamp();
   if not found then raise exception 'refresh';end if;
 elsif admin_ok and op in ('enable','disable') then
   update jetuna_private.concert_transfer_config set enabled=op='enable' returning * into cfg;
 elsif admin_ok and op in ('accept','decline') then
   select * into strict r from jetuna_private.concert_transfer where id=request_id and stage='sent' for update;
   if op='decline' then
     update jetuna_private.concert_transfer set stage='declined' where id=r.id;
   else
     if not ok or value is null or value!~'^[A-Za-z0-9-]{6,80}$' then raise exception 'invalid';end if;
     insert into public.orders(user_id,event_id,buyer_name,buyer_email,subtotal,fee,total,status,payment_provider)
       select r.buyer,ev.id,coalesce(nullif(full_name,''),'Зритель'),email,2000,0,2000,'pending','manual_sbp'
       from public.profiles where id=r.buyer returning id into strict oid_new;
     insert into public.order_items(order_id,tier_id,tier_name,price,qty) values(oid_new,tr.id,tr.name,2000,1);
     perform public.mark_order_paid(oid_new,'manual-'||r.code);
     if not exists(select from public.orders where id=oid_new and status='paid')
      or not exists(select from public.ticket_tiers where id=tr.id and sold=tr.sold+1) then raise exception 'issue';end if;
     update jetuna_private.concert_transfer set stage='paid',issued=oid_new,bank_ref=upper(value) where id=r.id;
   end if;
 elsif op is distinct from 'read' and not (admin_ok and op='queue') then raise insufficient_privilege;
 end if;
 if admin_ok and op in ('queue','enable','disable','accept','decline') then
  return jsonb_build_object('enabled',cfg.enabled,'rows',coalesce((select jsonb_agg(jsonb_build_object(
   'id',id,'code',code,'bank',bank,'sent',sent_at) order by sent_at) from jetuna_private.concert_transfer where stage='sent'),'[]'::jsonb));
 end if;
 select * into r from jetuna_private.concert_transfer where buyer=u order by created desc limit 1;
 return jsonb_build_object('open',ok and cfg.enabled and cfg.phone is not null and available>0,
 'id',r.id,'code',r.code,'stage',r.stage,'bank',r.bank,'deadline',r.deadline,'now',clock_timestamp(),
 'phone',case when r.stage='held' and ok and cfg.enabled then cfg.phone end);
end $$;
revoke all on function public.concert_transfer_step(text,uuid,text) from public,anon;
grant execute on function public.concert_transfer_step(text,uuid,text) to authenticated;