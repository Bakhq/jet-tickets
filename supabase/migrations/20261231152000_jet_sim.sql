-- Simulation only. No live payments, events, tickets or bank details.
create table public.jet_sim_shop (
 owner_id uuid primary key references auth.users on delete cascade,
 code uuid unique not null default gen_random_uuid(),
 method text not null check(method in ('sbp','card','bank','qr')),
 state text not null default 'review' check(state in ('review','approved','rejected')),
 enabled boolean not null default false
);
create table public.jet_sim_order (
 token uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.jet_sim_shop on delete cascade,
 buyer uuid not null references auth.users on delete cascade,
 method text not null,
 stage text not null default 'hold' check(stage in ('hold','sent','paid','cancel','refund','expired')),
 created timestamptz not null default now(),
 deadline timestamptz not null default now()+interval '15 minutes',
 changed timestamptz not null default now()
);
alter table public.jet_sim_order enable row level security;
alter table public.jet_sim_shop enable row level security;
revoke all on public.jet_sim_order, public.jet_sim_shop from public,anon,authenticated;
create index jet_sim_buyer on public.jet_sim_order(buyer);
create index jet_sim_owner on public.jet_sim_order(owner_id);
create function public.jet_sim(action text default 'read', item uuid default null, choice text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); boss boolean; org boolean; shop public.jet_sim_shop; ord public.jet_sim_order;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'login'; end if;
 select p.is_admin and auth.jwt()->>'aal'='aal2',p.role='organizer' into boss,org from public.profiles p where p.id=u;
 if not found then raise exception 'profile'; end if;
 perform pg_advisory_xact_lock(92714031);
 delete from public.jet_sim_order where created<now()-interval '7 days';
 update public.jet_sim_order set stage='expired',changed=deadline where stage='hold' and deadline<=clock_timestamp();
 if action='submit' and org then
   insert into public.jet_sim_shop(owner_id,method) values(u,choice)
   on conflict(owner_id) do update set method=excluded.method,enabled=false,state='review',code=gen_random_uuid();
 elsif action in ('approve','reject') and boss then
   update public.jet_sim_shop set state=case when action='approve' then 'approved' else 'rejected' end,enabled=false
   where code=item and owner_id<>u and (state='review' or action='reject') and (action='reject' or exists(select from public.profiles p where p.id=owner_id and p.role='organizer'));
   if not found then raise exception 'review'; end if;
 elsif action in ('enable','disable') and org then
   update public.jet_sim_shop set enabled=action='enable' where owner_id=u and code=item and state='approved';
   if not found then raise exception 'approval'; end if;
 elsif action='reserve' then
   select s.* into strict shop from public.jet_sim_shop s join public.profiles p on p.id=s.owner_id
   where s.code=item and s.enabled and s.state='approved' and p.role='organizer';
   if exists(select from public.jet_sim_order where buyer=u and stage in ('hold','sent')) then raise exception 'pending'; end if;
   if (select count(*) from public.jet_sim_order where owner_id=shop.owner_id and stage in ('hold','sent','paid'))>=40 then raise exception 'full'; end if;
   if (select count(*) from public.jet_sim_order where buyer=u)>=50 then raise exception 'limit'; end if;
   insert into public.jet_sim_order(owner_id,buyer,method) values(shop.owner_id,u,shop.method);
 elsif action in ('sent','cancel','confirm','decline','refund') then
   select * into strict ord from public.jet_sim_order where token=item;
   if action in ('sent','cancel') and ord.buyer=u and ord.stage='hold' and ord.deadline>clock_timestamp() then
     update public.jet_sim_order set stage=action,changed=now() where token=item;
   elsif org and ord.owner_id=u and ((ord.stage='sent' and action in ('confirm','decline')) or (ord.stage='paid' and action='refund')) then
     update public.jet_sim_order set stage=case action when 'confirm' then 'paid' when 'decline' then 'cancel' else 'refund' end,changed=now() where token=item;
   else raise exception 'state'; end if;
 elsif action is distinct from 'read' then raise exception 'denied';
 end if;
 return jsonb_build_object('now',clock_timestamp(),'admin',boss,'org',org,
 'shops',coalesce((select jsonb_agg(jsonb_build_object('code',s.code,'method',s.method,'state',s.state,'enabled',s.enabled,'mine',s.owner_id=u,'organizer',p.role='organizer','name',case when boss then p.company_name end))
 from public.jet_sim_shop s join public.profiles p on p.id=s.owner_id where boss or (org and s.owner_id=u)),'[]'::jsonb),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('id',token,'method',method,'stage',stage,'buyer',buyer=u,'seller',owner_id=u and org,'created',created,'changed',changed,'deadline',deadline) order by created desc)
 from public.jet_sim_order where buyer=u or (org and owner_id=u)),'[]'::jsonb));
end $$;
revoke all on function public.jet_sim(text,uuid,text) from public,anon;
grant execute on function public.jet_sim(text,uuid,text) to authenticated;