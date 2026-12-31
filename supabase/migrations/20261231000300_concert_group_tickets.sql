alter table jetuna_private.concert_transfer add column quantity integer not null default 1 check(quantity between 1 and 10), add column issued_ids uuid[];
CREATE OR REPLACE FUNCTION public.concert_transfer_step(op text DEFAULT 'read'::text, request_id uuid DEFAULT NULL::uuid, value text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=auth.uid(); cfg jetuna_private.concert_transfer_config;
 x jetuna_private.owner_pass; ev public.events; tr public.ticket_tiers;
 r jetuna_private.concert_transfer; admin_ok boolean; ok boolean; available int; oid_new uuid; n int:=1; ids uuid[]:='{}';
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
 select tr.capacity-tr.sold-coalesce(sum(quantity),0) into available from jetuna_private.concert_transfer where stage in ('held','sent');
 if op='reserve' then
   if value ~ '^(sber|tbank):([1-9]|10)$' then
     n:=split_part(value,':',2)::int;
     value:=split_part(value,':',1);
   elsif value is null or value not in ('sber','tbank') then raise exception 'invalid';end if;
   if not ok or not cfg.enabled or cfg.phone is null or available<n then raise exception 'unavailable';end if;
   if not exists(select from public.profiles where id=u and email is not null) then raise exception 'profile';end if;
   if (select count(*) from jetuna_private.concert_transfer where buyer=u and created>now()-interval '1 hour')>=6 then raise exception 'limit';end if;
   insert into jetuna_private.concert_transfer(buyer,bank,quantity) values(u,value,n);
   available:=available-n;
 elsif op in ('sent','cancel') then
   update jetuna_private.concert_transfer set stage=case when op='sent' then 'sent' else 'cancelled' end,
    sent_at=case when op='sent' then clock_timestamp() end
    where id=request_id and buyer=u and stage='held' and deadline>clock_timestamp();
   if not found then raise exception 'refresh';end if;
 elsif admin_ok and op in ('enable','disable') then
   update jetuna_private.concert_transfer_config set enabled=op='enable' returning * into cfg;
 elsif admin_ok and op in ('accept','accept_group','decline') then
   select * into strict r from jetuna_private.concert_transfer where id=request_id and stage='sent' for update;
   if op='decline' then
     update jetuna_private.concert_transfer set stage='declined' where id=r.id;
   else
     if (r.quantity>1)<>(op='accept_group') then raise exception 'refresh';end if;
     if not ok or value is null or value!~'^[A-Za-z0-9-]{6,80}$' then raise exception 'invalid';end if;
     for idx in 1..r.quantity loop
     insert into public.orders(user_id,event_id,buyer_name,buyer_email,subtotal,fee,total,status,payment_provider)
       select r.buyer,ev.id,coalesce(nullif(full_name,''),'Зритель'),email,2000,0,2000,'pending','manual_sbp'
       from public.profiles where id=r.buyer returning id into strict oid_new;
     insert into public.order_items(order_id,tier_id,tier_name,price,qty) values(oid_new,tr.id,tr.name,2000,1);
     perform public.mark_order_paid(oid_new,'manual-'||r.code||case when r.quantity=1 then '' else '-'||idx::text end);
     if not exists(select from public.orders where id=oid_new and status='paid')
      or not exists(select from public.ticket_tiers where id=tr.id and sold=tr.sold+idx) then raise exception 'issue';end if;
     ids:=array_append(ids,oid_new);
     end loop;
     update jetuna_private.concert_transfer set stage='paid',issued=ids[1],issued_ids=ids,bank_ref=upper(value) where id=r.id;
   end if;
 elsif op is distinct from 'read' and not (admin_ok and op='queue') then raise insufficient_privilege;
 end if;
 if admin_ok and op in ('queue','enable','disable','accept','accept_group','decline') then
  return jsonb_build_object('enabled',cfg.enabled,'rows',coalesce((select jsonb_agg(jsonb_build_object(
   'quantity',quantity,'id',id,'code',code,'bank',bank,'sent',sent_at) order by sent_at) from jetuna_private.concert_transfer where stage='sent'),'[]'::jsonb));
 end if;
 select * into r from jetuna_private.concert_transfer where buyer=u order by created desc limit 1;
 return jsonb_build_object('open',ok and cfg.enabled and cfg.phone is not null and available>0,
 'remaining',greatest(available,0),'quantity',r.quantity,'id',r.id,'code',r.code,'stage',r.stage,'bank',r.bank,'deadline',r.deadline,'now',clock_timestamp(),
 'phone',case when r.stage='held' and ok and cfg.enabled then cfg.phone end);
end $function$
;
CREATE OR REPLACE FUNCTION public.check_in_ticket(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_order record;
  v_event record;
begin
  select o.* into v_order from public.orders o where o.id = p_order_id for update;
  if v_order is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  select e.* into v_event from public.events e where e.id = v_order.event_id;
  if v_event is null or auth.uid() is null or v_event.organizer_id is distinct from auth.uid() then
    return jsonb_build_object('status', 'forbidden');
  end if;

  if v_order.status <> 'paid' then
    return jsonb_build_object('status', 'not_paid', 'event_title', v_event.title,
      'buyer_name', v_order.buyer_name, 'order_number', v_order.order_number);
  end if;

  if v_order.checked_in_at is not null then
    return jsonb_build_object('status', 'already_checked_in', 'checked_in_at', v_order.checked_in_at,
      'event_title', v_event.title, 'buyer_name', v_order.buyer_name, 'order_number', v_order.order_number);
  end if;

  update public.orders set checked_in_at = now(), checked_in_by = auth.uid() where id = p_order_id;
  return jsonb_build_object('status', 'ok', 'event_title', v_event.title, 'buyer_name', v_order.buyer_name,
    'order_number', v_order.order_number,
    'tier_summary', (select string_agg(oi.tier_name || ' × ' || oi.qty, ', ')
                     from public.order_items oi where oi.order_id = p_order_id));
end;
$function$
;