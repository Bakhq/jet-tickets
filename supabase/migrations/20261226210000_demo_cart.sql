begin;
-- One illustrative 5 x 6 room per event, shared by every paid tier.
create table public.demo_holds (
 id uuid primary key default gen_random_uuid(),
 buyer uuid not null references auth.users on delete cascade,
 event_id uuid not null references public.events on delete cascade,
 tier uuid not null references public.ticket_tiers on delete cascade,
 seats integer[] not null,
 unit_price numeric not null,
 promo text not null,
 expires timestamptz not null default (now()+interval '15 minutes'),
 unique(buyer,event_id)
);
alter table public.demo_holds enable row level security;
revoke all on public.demo_holds from public,anon,authenticated;
create index demo_hold_expiry on public.demo_holds(event_id,expires);
alter table public.demo_gifts add column demo_seat integer, add column demo_event uuid references public.events on delete cascade;
create unique index demo_taken on public.demo_gifts(demo_event,demo_seat) where demo_seat is not null and not revoked;

create function public.demo_cart(action text, target uuid, selection integer[] default '{}',
 coupon text default '', reservation uuid default null, expected numeric default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 ev uuid;
 t public.ticket_tiers%rowtype;
 h public.demo_holds%rowtype;
 occupied integer[];
 n integer;
 begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'Login required'; end if;
 select event_id into ev from public.ticket_tiers where id=target;
 if ev is null then return '{"status":"unavailable"}'; end if;
 perform pg_advisory_xact_lock(hashtextextended(ev::text,73));
 select * into h from public.demo_holds where event_id=ev and buyer=u;
 if action='release' then
   delete from public.demo_holds where buyer=u and id=reservation and event_id=ev;
   return '{"status":"released"}';
 end if;
 select tt.* into t from public.ticket_tiers tt join public.events e on e.id=tt.event_id
 where tt.id=target and tt.event_id=ev and not tt.archived and tt.price>0 and e.status='active'
 and not coalesce(e.free_registration_enabled,false)
 and (e.event_date+coalesce(e.event_time,time '23:59:59'))> (clock_timestamp() at time zone 'Europe/Moscow')
 and (tt.starts_at is null or tt.starts_at<=now()) and (tt.ends_at is null or tt.ends_at>now())
 for share of tt,e;
 if not found then return '{"status":"unavailable"}'; end if;
 delete from public.demo_holds where event_id=ev and expires<=clock_timestamp();
 if h.expires<=clock_timestamp() then h:=null; end if;
 if action='confirm' then
   if h.id is null or h.id is distinct from reservation or h.tier<>target then return '{"status":"expired"}'; end if;
   if h.unit_price<>t.price or cardinality(h.seats)>coalesce(t.per_buyer,6) then return '{"status":"changed"}'; end if;
   foreach n in array h.seats loop
     insert into public.demo_gifts(sender,holder,tier,label,greeting,invitation,qr,demo_event,demo_seat)
     values(u,u,target,'Ряд '||((n-1)/6+1)||' · место '||((n-1)%6+1),'',null,gen_random_uuid(),ev,n);
   end loop;
   delete from public.demo_holds where id=h.id;
   return '{"status":"issued"}';
 end if;
 select coalesce(array_agg(s),'{}') into occupied from (
  select unnest(seats) s from public.demo_holds where event_id=ev and buyer<>u
  union all select demo_seat from public.demo_gifts where demo_event=ev and not revoked
 ) a;
 if action='reserve' then
   if h.id is not null then return '{"status":"existing"}'; end if;
   if expected is distinct from t.price then return '{"status":"changed"}'; end if;
   if coupon is null or coupon not in ('','PAMIR10') then return '{"status":"promo"}'; end if;
   if selection is null or array_ndims(selection)<>1 or cardinality(selection) not between 1 and least(6,coalesce(t.per_buyer,6))
    or cardinality(selection)<>(select count(distinct x) from unnest(selection) x where x between 1 and 30)
    then return '{"status":"invalid"}'; end if;
   if occupied && selection then return '{"status":"busy"}'; end if;
   insert into public.demo_holds(buyer,event_id,tier,seats,unit_price,promo,expires)
   values(u,ev,target,selection,t.price,coupon,clock_timestamp()+interval '15 minutes') returning * into h;
 elsif action is distinct from 'state' then return '{"status":"invalid"}'; end if;
 return jsonb_build_object('status','ready','occupied',occupied,'id',h.id,'tier',h.tier,
 'seats',h.seats,'price',coalesce(h.unit_price,t.price),'promo',h.promo,
 'total',round(h.unit_price*cardinality(h.seats)*case when h.promo='PAMIR10' then 0.9 else 1 end,2),
 'seconds',greatest(0,floor(extract(epoch from h.expires-clock_timestamp()))));
end $$;
revoke all on function public.demo_cart(text,uuid,integer[],text,uuid,numeric) from public,anon;
grant execute on function public.demo_cart(text,uuid,integer[],text,uuid,numeric) to authenticated;
commit;
