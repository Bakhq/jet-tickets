begin;
alter table public.events add column holds_enabled boolean not null default false
 check(not holds_enabled or free_registration_enabled is false);
alter table public.orders add column ticket_hold_id uuid;
create unique index order_hold_once on public.orders(ticket_hold_id) where ticket_hold_id is not null;
create table jetuna_private.sold_places(
 event_id uuid not null references public.events(id) on delete cascade,
 tier_id uuid not null,seat_row int not null,seat_no int not null,order_id uuid not null,
 primary key(event_id,seat_row,seat_no)
);
alter table jetuna_private.sold_places enable row level security;
revoke all on jetuna_private.sold_places from public,anon,authenticated;
create index sold_places_tier on jetuna_private.sold_places(tier_id);
create table jetuna_private.ticket_holds(
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 buyer uuid not null references auth.users(id) on delete cascade,
 expires timestamptz not null,
 unique(event_id,buyer),unique(id,event_id)
);
create index ticket_holds_expiry on jetuna_private.ticket_holds(expires);
create table jetuna_private.held_units(
 hold_id uuid not null,event_id uuid not null,tier_id uuid not null,
 seat_row int,seat_no int,unit_price int not null check(unit_price>0),
 foreign key(hold_id,event_id) references jetuna_private.ticket_holds(id,event_id) on delete cascade,
 check((seat_row is null)=(seat_no is null)),
 unique(event_id,seat_row,seat_no)
);
create index held_units_hold on jetuna_private.held_units(hold_id);
create index held_units_tier on jetuna_private.held_units(tier_id);
alter table jetuna_private.ticket_holds enable row level security;
alter table jetuna_private.held_units enable row level security;
revoke all on jetuna_private.ticket_holds,jetuna_private.held_units from public,anon,authenticated;

-- Changing the seat inventory or unpublishing invalidates earlier quotes.
create function jetuna_private.invalidate_ticket_holds() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='events' then
  if (new.seat_columns,new.seat_aisle,new.holds_enabled) is distinct from (old.seat_columns,old.seat_aisle,old.holds_enabled)
    and exists(select from jetuna_private.sold_places where event_id=old.id)
    then raise object_not_in_prerequisite_state; end if;
  if (new.status,new.holds_enabled,new.seat_columns,new.seat_aisle,new.event_date,new.event_time,new.free_registration_enabled)
   is distinct from (old.status,old.holds_enabled,old.seat_columns,old.seat_aisle,old.event_date,old.event_time,old.free_registration_enabled)
   then delete from jetuna_private.ticket_holds where event_id=old.id; end if;
 else
  if tg_op='UPDATE' and (to_jsonb(old)-'sold')=(to_jsonb(new)-'sold') then return null; end if;
  if exists(select from jetuna_private.sold_places where event_id in (old.event_id,new.event_id))
    then raise object_not_in_prerequisite_state; end if;
  if tg_op<>'INSERT' then delete from jetuna_private.ticket_holds where event_id=old.event_id; end if;
  if tg_op<>'DELETE' then delete from jetuna_private.ticket_holds where event_id=new.event_id; end if;
 end if;
 return null;
end $$;
revoke all on function jetuna_private.invalidate_ticket_holds() from public,anon,authenticated;
create trigger event_hold_change after update on public.events for each row execute function jetuna_private.invalidate_ticket_holds();
create trigger tier_hold_change after insert or update or delete on public.ticket_tiers for each row execute function jetuna_private.invalidate_ticket_holds();

create function jetuna_private.buyer_room(tier_arg uuid,limit_arg int) returns bigint
language sql stable security definer set search_path='' as $$
 select case when limit_arg is null then 10 else least(10,limit_arg-coalesce((
  select sum(i.qty) from public.order_items i join public.orders o on o.id=i.order_id
  where i.tier_id=tier_arg and o.user_id=auth.uid() and o.status in ('paid','refund_requested')
 ),0)) end
$$;
revoke all on function jetuna_private.buyer_room(uuid,int) from public,anon,authenticated;
create function jetuna_private.ticket_hold(event_arg uuid,op text,args jsonb)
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
 n int;
 reserved int;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
  or op is null or op not in ('status','hold','cancel') then raise insufficient_privilege; end if;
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
  'id',mine.id,'expires',mine.expires,'server_time',now_at,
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
create function public.ticket_hold(event_arg uuid,op text,args jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select jetuna_private.ticket_hold(event_arg,op,args)
$$;
revoke all on function jetuna_private.ticket_hold(uuid,text,jsonb),public.ticket_hold(uuid,text,jsonb) from public,anon;
grant execute on function jetuna_private.ticket_hold(uuid,text,jsonb),public.ticket_hold(uuid,text,jsonb) to authenticated;
-- No payment initiation or client-facing confirmation API. This guard runs only
-- when the trusted order writer changes an order to paid for an opted-in event.
create function jetuna_private.match_paid_hold() returns trigger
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
 if new.subtotal is distinct from (select sum(unit_price) from jetuna_private.held_units where hold_id=reservation.id)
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
revoke all on function jetuna_private.match_paid_hold() from public,anon,authenticated;
create trigger require_valid_hold before insert or update of status on public.orders
 for each row execute function jetuna_private.match_paid_hold();
commit;
