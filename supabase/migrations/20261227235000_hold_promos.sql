begin;
alter table public.event_outreach_drafts add column promo_active boolean not null default false;
alter table jetuna_private.ticket_holds add column promo text, add column discount bigint not null default 0 check(discount>=0);
alter table public.orders add column hold_discount bigint not null default 0;
alter table public.event_outreach_drafts
 add column promo_from timestamptz, add column promo_until timestamptz,
 add column promo_limit int check(promo_limit between 1 and 1000000),
 add column buyer_limit int check(buyer_limit between 1 and 1000000),
 add constraint promo_window check(promo_from<promo_until);
alter table jetuna_private.ticket_holds add column promo_id uuid;
create index live_promo on jetuna_private.ticket_holds(promo_id,buyer) where promo_id is not null;
create table jetuna_private.promo_uses(
 order_id uuid primary key references public.orders(id) on delete cascade,
 promo_id uuid not null,buyer uuid not null,saving bigint not null
);
create index used_promo on jetuna_private.promo_uses(promo_id,buyer);
create table jetuna_private.promo_attempts(
 buyer uuid primary key references auth.users(id) on delete cascade,
 since_time timestamptz not null, attempts int not null
);
alter table jetuna_private.promo_attempts enable row level security;
alter table jetuna_private.promo_uses enable row level security;
revoke all on jetuna_private.promo_attempts,jetuna_private.promo_uses from public,anon,authenticated;

create function jetuna_private.promo_settings(code_id uuid,settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d public.event_outreach_drafts%rowtype;
begin
 if auth.uid() is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege; end if;
 select p.* into d from public.event_outreach_drafts p join public.events e on e.id=p.event_id
 where p.id=code_id and p.kind in ('percent','rub') and p.owner_id=auth.uid() and e.organizer_id=auth.uid() for update of p;
 if not found then raise insufficient_privilege; end if;
 if settings is not null then
  if (settings->>'kind') is null or settings->>'kind' not in ('percent','rub')
    or (settings->>'amount') is null or (settings->>'amount')::int not between 1 and
      (case when settings->>'kind'='percent' then 100 else 1000000 end) then raise invalid_parameter_value; end if;
  update public.event_outreach_drafts set kind=settings->>'kind',amount=(settings->>'amount')::int,
   promo_from=(settings->>'promo_from')::timestamptz,promo_until=(settings->>'promo_until')::timestamptz,
   promo_limit=(settings->>'promo_limit')::int,buyer_limit=(settings->>'buyer_limit')::int
   where id=code_id returning * into d;
 end if;
 return jsonb_build_object('amount',d.amount,'kind',d.kind,'promo_from',d.promo_from,'promo_until',d.promo_until,
  'promo_limit',d.promo_limit,'buyer_limit',d.buyer_limit,
  'held',(select count(*) from jetuna_private.ticket_holds where promo_id=d.id and expires>clock_timestamp()),
  'used',(select count(*) from jetuna_private.promo_uses where promo_id=d.id),
  'saved',(select coalesce(sum(saving),0) from jetuna_private.promo_uses where promo_id=d.id));
end $$;
create function public.promo_settings(code_id uuid,settings jsonb) returns jsonb
language sql security invoker set search_path='' as $$select jetuna_private.promo_settings(code_id,settings)$$;
revoke all on function public.promo_settings(uuid,jsonb),jetuna_private.promo_settings(uuid,jsonb) from public,anon;
grant execute on function public.promo_settings(uuid,jsonb),jetuna_private.promo_settings(uuid,jsonb) to authenticated;
create function jetuna_private.set_promo(code_id uuid,enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege; end if;
 update public.event_outreach_drafts d set promo_active=enabled from public.events e
 where d.id=code_id and d.event_id=e.id and d.kind in ('percent','rub')
 and d.owner_id=auth.uid() and e.organizer_id=auth.uid();
 return found;
end $$;
create function public.set_promo(code_id uuid,enabled boolean) returns boolean
language sql security invoker set search_path='' as $$select jetuna_private.set_promo(code_id,enabled)$$;
revoke all on function public.set_promo(uuid,boolean),jetuna_private.set_promo(uuid,boolean) from public,anon;
grant execute on function public.set_promo(uuid,boolean),jetuna_private.set_promo(uuid,boolean) to authenticated;
create or replace function jetuna_private.ticket_hold(event_arg uuid,op text,args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 ev public.events%rowtype;
 tier public.ticket_tiers%rowtype;
 mine jetuna_private.ticket_holds%rowtype;
 now_at timestamptz;
 deadline timestamptz;
 item jsonb;
 units jsonb:='[]';
 result jsonb;
 offset_rows int;
 tries int; uses_total bigint; uses_buyer bigint;
 deal public.event_outreach_drafts%rowtype; gross bigint; savings bigint;
 n int;
 reserved int;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
  or op is null or op not in ('status','hold','cancel','promo') then raise insufficient_privilege; end if;
 if op='status' then
  select * into ev from public.events where id=event_arg and status='active' and holds_enabled;
 else
  -- Serialize writers for the same event, including different buyers and tiers.
  select * into ev from public.events where id=event_arg and status='active' and holds_enabled for update;
 end if;
 if not found or ev.organizer_id=actor or ev.free_registration_enabled then return '{"state":"closed"}'; end if;
 if op='hold' then
  perform 1 from public.ticket_tiers where event_id=ev.id order by id for update;
 end if;
 now_at:=clock_timestamp();
 deadline:=(ev.event_date+coalesce(ev.event_time,time '23:59')) at time zone 'Europe/Moscow';
 if deadline is null or deadline<=now_at then return '{"state":"closed"}'; end if;
 if op<>'status' then
  delete from jetuna_private.ticket_holds where event_id=ev.id and expires<=now_at;
  -- Bound opportunistic cleanup even for events that receive no further traffic.
  delete from jetuna_private.ticket_holds where id in (
   select id from jetuna_private.ticket_holds where expires<=now_at order by expires limit 100 for update skip locked
  );
 end if;
 if op='cancel' then
  delete from jetuna_private.ticket_holds where event_id=ev.id and buyer=actor and id=(args->>'id')::uuid;
 end if;
 select * into mine from jetuna_private.ticket_holds where event_id=ev.id and buyer=actor and expires>now_at;
 if op='promo' then
  if mine.id is null or mine.id is distinct from (args->>'id')::uuid then return '{"state":"unavailable"}'; end if;
  select sum(unit_price) into gross from jetuna_private.held_units where hold_id=mine.id;
  savings:=0;
  if args->>'code' is distinct from '' then
   insert into jetuna_private.promo_attempts as a values(actor,now_at,1)
    on conflict(buyer) do update set
    attempts=case when a.since_time<=now_at-interval '1 minute' then 1 else a.attempts+1 end,
    since_time=case when a.since_time<=now_at-interval '1 minute' then now_at else a.since_time end
    returning attempts into tries;
   if tries>12 then return '{"state":"slow_down"}'; end if;
   select * into deal from public.event_outreach_drafts where event_id=ev.id and owner_id=ev.organizer_id
    and promo_active and kind in ('percent','rub') and label=upper(trim(args->>'code')) for share;
   if not found then return '{"state":"invalid_code"}'; end if;
   if deal.promo_from>clock_timestamp() or deal.promo_until<=clock_timestamp() then return '{"state":"invalid_code"}'; end if;
   -- The event row is already locked by every reservation and confirmation writer.
   select count(*),count(*) filter(where buyer=actor) into uses_total,uses_buyer from (
    select buyer from jetuna_private.ticket_holds where promo_id=deal.id and id<>mine.id and expires>clock_timestamp()
    union all select buyer from jetuna_private.promo_uses where promo_id=deal.id
   ) usage_rows;
   if uses_total>=deal.promo_limit or uses_buyer>=deal.buyer_limit then return '{"state":"invalid_code"}'; end if;
   savings:=least(gross,case when deal.kind='percent' then gross*deal.amount/100 else deal.amount end);
   if savings<1 then return '{"state":"invalid_code"}'; end if;
  end if;
  update jetuna_private.ticket_holds set promo_id=deal.id,promo=deal.label,discount=savings
   where id=mine.id and expires>clock_timestamp() returning * into mine;
  if not found then return '{"state":"unavailable"}'; end if;
 end if;
 if op='hold' and mine.id is null then
  units:=args->'units';
  if jsonb_typeof(units) is distinct from 'array' or jsonb_array_length(units) not between 1 and 10
    or (args->>'revision')::bigint is distinct from ev.moderation_revision
    or (args->>'columns')::int is distinct from ev.seat_columns then raise invalid_parameter_value; end if;
  deadline:=least(deadline,now_at+interval '10 minutes');
  for item in select value from jsonb_array_elements(units) loop
   select * into tier from public.ticket_tiers where id=(item->>'tier')::uuid and event_id=ev.id and not archived;
   if not found or tier.price<=0 or tier.price is distinct from (item->>'price')::int
    or tier.starts_at>now_at or tier.ends_at<=now_at then return '{"state":"unavailable"}'; end if;
   deadline:=least(deadline,tier.ends_at);
   select count(*) into n from jsonb_array_elements(units) u where (u->>'tier')::uuid=tier.id;
   select count(*) into reserved from jetuna_private.held_units where tier_id=tier.id;
   if n>jetuna_private.buyer_room(tier.id,tier.per_buyer) or n+reserved+tier.sold>tier.capacity then return '{"state":"unavailable"}'; end if;
   if ev.seat_columns>0 then
    -- Never infer which legacy seats were sold.
    if tier.sold<>(select count(*) from jetuna_private.sold_places where tier_id=tier.id)
     or exists(select from jetuna_private.sold_places where event_id=ev.id and seat_row=(item->>'row')::int and seat_no=(item->>'pos')::int) then return '{"state":"unavailable"}'; end if;
    select coalesce(sum(ceil(capacity::numeric/ev.seat_columns)),0) into offset_rows
     from public.ticket_tiers where event_id=ev.id and not archived and price>0 and capacity>0
     and (coalesce(sort_order,0),id)<(coalesce(tier.sort_order,0),tier.id);
    if item->>'row' is null or item->>'pos' is null or (item->>'pos')::int not between 1 and ev.seat_columns
     or ((item->>'row')::bigint-offset_rows-1)*ev.seat_columns+(item->>'pos')::int not between 1 and tier.capacity
     then raise invalid_parameter_value; end if;
   elsif item->>'row' is not null or item->>'pos' is not null then raise invalid_parameter_value;
   end if;
  end loop;
  begin
   insert into jetuna_private.ticket_holds(event_id,buyer,expires) values(ev.id,actor,deadline) returning * into mine;
   insert into jetuna_private.held_units(hold_id,event_id,tier_id,seat_row,seat_no,unit_price)
    select mine.id,ev.id,t.id,(u->>'row')::int,(u->>'pos')::int,t.price
    from jsonb_array_elements(units) u join public.ticket_tiers t on t.id=(u->>'tier')::uuid;
  exception when unique_violation then return '{"state":"unavailable"}';
  end;
 end if;
 select jsonb_build_object('state',case when mine.id is null then 'ready' else 'held' end,
  'id',mine.id,'promo',mine.promo,'discount',mine.discount,'expires',mine.expires,'server_time',now_at,
  'units',coalesce((select jsonb_agg(jsonb_build_object('tier',tier_id,'row',seat_row,'pos',seat_no,'price',unit_price))
    from jetuna_private.held_units where hold_id=mine.id),'[]'),
  'inventory',coalesce((select jsonb_agg(jsonb_build_object('tier',t.id,
    'remaining',case when t.starts_at>now_at or t.ends_at<=now_at or (ev.seat_columns>0 and t.sold<>(select count(*) from jetuna_private.sold_places where tier_id=t.id)) then 0
     else greatest(0,least(t.capacity-t.sold-s.n,jetuna_private.buyer_room(t.id,t.per_buyer))) end,'taken',s.taken||coalesce((select jsonb_agg(seat_row||'-'||seat_no) from jetuna_private.sold_places where tier_id=t.id),'[]'::jsonb)))
    from public.ticket_tiers t cross join lateral (
     select count(*) n,coalesce(jsonb_agg(u.seat_row||'-'||u.seat_no) filter(where u.seat_row is not null),'[]') taken
     from jetuna_private.held_units u join jetuna_private.ticket_holds h on h.id=u.hold_id
     where u.tier_id=t.id and h.expires>now_at) s
    where t.event_id=ev.id and t.price>0 and not t.archived),'[]')) into result;
 return result;
end $$;
create or replace function jetuna_private.match_paid_hold() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 ev public.events%rowtype;
 reservation jetuna_private.ticket_holds%rowtype;
 line record;
begin
 if new.status is distinct from 'paid' then return new; end if;
 if tg_op='UPDATE' and old.status='paid' then
  if old.ticket_hold_id is distinct from new.ticket_hold_id or old.event_id is distinct from new.event_id
    or old.user_id is distinct from new.user_id then raise invalid_parameter_value; end if;
  return new;
 end if;
 select * into ev from public.events where id=new.event_id for update;
 if not found or not ev.holds_enabled then
  if new.ticket_hold_id is not null then raise invalid_parameter_value; end if;
  return new;
 end if;
 if tg_op='INSERT' or old.status is distinct from 'pending' or ev.status<>'active'
  or new.event_id is distinct from old.event_id or new.user_id is distinct from old.user_id
  or new.ticket_hold_id is distinct from old.ticket_hold_id then raise invalid_parameter_value; end if;
 select * into reservation from jetuna_private.ticket_holds
  where id=new.ticket_hold_id and event_id=ev.id and buyer=new.user_id for update;
 if not found or reservation.expires<=clock_timestamp() then raise invalid_parameter_value; end if;
 perform 1 from public.order_items where order_id=new.id for update;
 if reservation.promo_id is not null then
  insert into jetuna_private.promo_uses values(new.id,reservation.promo_id,reservation.buyer,reservation.discount);
 end if;
 new.hold_discount:=reservation.discount;
 if new.subtotal is distinct from (select sum(unit_price)-reservation.discount from jetuna_private.held_units where hold_id=reservation.id)
  or exists(select from public.order_items where order_id=new.id and (qty is null or qty<1))
  or exists(
    select from (select tier_id,unit_price as price,count(*) n from jetuna_private.held_units
       where hold_id=reservation.id group by tier_id,unit_price) h
    full join (select tier_id,price,sum(qty) n from public.order_items where order_id=new.id group by tier_id,price) o
    using(tier_id,price) where h.n is distinct from o.n
  ) then raise invalid_parameter_value; end if;
 insert into jetuna_private.sold_places(event_id,tier_id,seat_row,seat_no,order_id)
  select event_id,tier_id,seat_row,seat_no,new.id from jetuna_private.held_units
  where hold_id=reservation.id and seat_row is not null;
 for line in select tier_id,count(*) qty from jetuna_private.held_units where hold_id=reservation.id group by tier_id order by tier_id loop
  update public.ticket_tiers set sold=sold+line.qty where id=line.tier_id and event_id=ev.id and not archived
   and sold+line.qty<=capacity;
  if not found then raise invalid_parameter_value; end if;
 end loop;
 delete from jetuna_private.ticket_holds where id=reservation.id;
 return new;
end $$;

create or replace function jetuna_private.my_ticket_holds() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'hold_id',h.id,'event_id',e.id,'title',e.title,'expires',h.expires,'server_time',statement_timestamp(),
   'qty',items.qty,'discount',h.discount,'subtotal',items.subtotal-h.discount
 ) order by h.expires),'[]'::jsonb)
 from jetuna_private.ticket_holds h join public.events e on e.id=h.event_id
 cross join lateral (select count(*) qty,sum(unit_price) subtotal
 from jetuna_private.held_units where hold_id=h.id) items
 where h.buyer=auth.uid() and h.expires>statement_timestamp() and items.qty>0
 and coalesce(auth.jwt()->>'is_anonymous','false')='false'
 and e.status='active' and e.holds_enabled
$$;
commit;
