-- Sandbox only. No orders, inventory updates, payments or production check-ins.
begin;
create table public.demo_gifts (
 id uuid primary key default gen_random_uuid(),
 sender uuid not null references auth.users on delete cascade,
 holder uuid references auth.users on delete cascade,
 tier uuid not null references public.ticket_tiers on delete cascade,
 label text not null check(length(label) between 1 and 50),
 greeting text not null check(length(greeting)<=240),
 invitation uuid unique default gen_random_uuid(),
 qr uuid unique,
 created_at timestamptz not null default now(),
 used_at timestamptz,
 revoked boolean not null default false
);
create index demo_sender on public.demo_gifts(sender,created_at);
create index demo_holder on public.demo_gifts(holder);
alter table public.demo_gifts enable row level security;
revoke all on public.demo_gifts from public, anon, authenticated;

create function public.demo_wallet(action text, token uuid default null, target uuid default null,
 recipient text default '', message text default '') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 g public.demo_gifts%rowtype;
 result jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'Login required'; end if;
 if action='issue' then
   perform pg_advisory_xact_lock(hashtextextended(u::text,72));
   if (select count(*) from public.demo_gifts where sender=u and created_at>now()-interval '24 hours')>=10 then
     return '{"status":"limit"}'; end if;
   insert into public.demo_gifts(sender,tier,label,greeting)
   select u,t.id,btrim(recipient),message from public.ticket_tiers t join public.events e on e.id=t.event_id
   where t.id=target and not t.archived and t.price>0 and e.status='active'
   and e.event_date >= (now() at time zone 'Europe/Moscow')::date
   returning * into g;
   if found then return jsonb_build_object('invitation',g.invitation); end if;
 elsif action='claim' then
   update public.demo_gifts d set holder=u, invitation=null, qr=gen_random_uuid()
   from public.ticket_tiers t join public.events e on e.id=t.event_id
   where d.invitation=token and d.holder is null and not d.revoked and d.tier=t.id
     and e.status='active' and not t.archived and e.event_date >= (now() at time zone 'Europe/Moscow')::date
   returning d.* into g;
   if found then return '{"status":"claimed"}'; end if;
 elsif action='cancel' then
   update public.demo_gifts set revoked=true, invitation=null where id=token and used_at is null
     and not revoked and (holder=u or (holder is null and sender=u));
   if found then return '{"status":"cancelled"}'; end if;
 elsif action='list' then
   select coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'title',e.title,'day',to_char(e.event_date,'DD.MM.YYYY'),'time',left(e.event_time::text,5),
    'venue',concat_ws(' · ',e.city,e.venue,e.address),'tier',t.name,'recipient',d.label,'message',d.greeting,
    'mine',d.holder=u,'status',s.state,
    'code',case when d.holder=u and s.state='active' then d.qr end,
    'invitation',case when d.sender=u and s.state='pending' then d.invitation end
   ) order by d.created_at desc),'[]'::jsonb) into result
   from public.demo_gifts d join public.ticket_tiers t on t.id=d.tier join public.events e on e.id=t.event_id
   cross join lateral (select case when d.used_at is not null then 'used'
    when d.revoked or e.status<>'active' or t.archived or e.event_date<(now() at time zone 'Europe/Moscow')::date then 'cancelled'
    when d.holder is null then 'pending' else 'active' end as state) s
   where (d.sender=u or d.holder=u) and e.status in ('active','completed','cancelled');
   return result;
 elsif action in ('events','scan') and exists(select from public.profiles where id=u and role='organizer') then
   if action='events' then
     return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'day',event_date)),'[]'::jsonb)
      from public.events where organizer_id=u and status='active');
   end if;
   select d.* into g from public.demo_gifts d join public.ticket_tiers t on t.id=d.tier
   join public.events e on e.id=t.event_id
   where d.qr=token and e.id=target and e.organizer_id=u and e.status='active' and not t.archived
    and e.event_date >= (now() at time zone 'Europe/Moscow')::date for update of d;
   if found then
     if g.revoked then return '{"status":"cancelled"}'; end if;
     if g.used_at is not null then return jsonb_build_object('status','already_checked_in','checked_in_at',g.used_at); end if;
     update public.demo_gifts set used_at=now() where id=g.id;
     return '{"status":"ok"}';
   end if;
 end if;
 return '{"status":"not_found"}';
end $$;
revoke all on function public.demo_wallet(text,uuid,uuid,text,text) from public,anon;
grant execute on function public.demo_wallet(text,uuid,uuid,text,text) to authenticated;
commit;
