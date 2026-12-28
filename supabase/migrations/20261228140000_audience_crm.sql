begin;
create table jetuna_private.crm_members(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 visitor uuid not null references public.profiles(id) on delete cascade,
 nickname text not null check(length(nickname) between 1 and 60 and nickname !~ '[[:cntrl:]]'),
 invitations boolean not null, excel boolean not null, agreed_at timestamptz not null default now(),
 unique(owner_id,visitor),check(owner_id<>visitor)
);
create index crm_visitor on jetuna_private.crm_members(visitor);
create table jetuna_private.crm_invites(
 member_id uuid references jetuna_private.crm_members(id) on delete cascade,
 event_id uuid references public.events(id) on delete cascade,
 sent_at timestamptz not null default now(),primary key(member_id,event_id)
);
alter table jetuna_private.crm_members enable row level security;
alter table jetuna_private.crm_invites enable row level security;
revoke all on jetuna_private.crm_members,jetuna_private.crm_invites from public,anon,authenticated;
create function jetuna_private.audience_crm(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 org uuid:=(args->>'owner')::uuid;
 member uuid:=(args->>'member')::uuid;
 target uuid:=(args->>'event')::uuid;
 today date:=(now() at time zone 'Europe/Moscow')::date;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 if op='leave' then
  delete from jetuna_private.crm_members where owner_id=org and visitor=actor;
  return 'true';
 elsif op='agree' then
  if not exists(select from public.organizer_public_profiles p join public.profiles r on r.id=p.organizer_id
    where p.organizer_id=org and p.published and r.role='organizer') then raise insufficient_privilege; end if;
  insert into jetuna_private.crm_members(owner_id,visitor,nickname,invitations,excel)
   values(org,actor,btrim(args->>'name'),args->'invite'='true',args->'excel'='true')
   on conflict(owner_id,visitor) do update set nickname=excluded.nickname,invitations=excluded.invitations,excel=excluded.excel,agreed_at=now()
   returning id into member;
  if args->'invite'='false' then delete from jetuna_private.crm_invites where member_id=member; end if;
  return 'true';
 elsif op='mine' then
  return coalesce((select jsonb_agg(jsonb_build_object('owner',m.owner_id,'name',m.nickname,'invite',m.invitations,'excel',m.excel,
   'organizer',case when p.published then p.display_name end,
   'events',coalesce((select jsonb_agg(jsonb_build_object('title',e.title,'day',e.event_date,'slug',e.slug) order by e.event_date)
   from jetuna_private.crm_invites i join public.events e on e.id=i.event_id
   where m.invitations and i.member_id=m.id and e.organizer_id=m.owner_id and e.status='active' and e.event_date>=today),'[]')))
   from jetuna_private.crm_members m left join public.organizer_public_profiles p on p.organizer_id=m.owner_id
   where m.visitor=actor and (org is null or m.owner_id=org)),'[]');
 end if;
 if not exists(select from public.profiles where id=actor and role='organizer') then raise insufficient_privilege; end if;
 if op='invite' then
  perform 1 from jetuna_private.crm_members where id=member and owner_id=actor and invitations for update;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.events where id=target and organizer_id=actor and status='active' and event_date>=today for share;
  if not found then raise insufficient_privilege; end if;
  insert into jetuna_private.crm_invites(member_id,event_id) values(member,target) on conflict do nothing;
  return 'true';
 elsif op in ('list','export') then
  return (
   with members as (select * from jetuna_private.crm_members where owner_id=actor and (op='list' or excel)),
   mine as (select id,title,event_date,status from public.events where organizer_id=actor),
   history as (
    select m.id,e.id eid,e.title,e.event_date,'registration' kind from members m join public.event_registrations r on r.user_id=m.visitor join mine e on e.id=r.event_id
    union all
    select distinct m.id,e.id,e.title,e.event_date,'checkin' from members m join public.orders o on o.user_id=m.visitor join mine e on e.id=o.event_id
    where o.status='paid' and o.checked_in_at is not null
   )
   select jsonb_build_object('members',coalesce((select jsonb_agg(jsonb_build_object(
    'id',m.id,'name',m.nickname,'invite',m.invitations,'excel',m.excel,
    'history',coalesce((select jsonb_agg(jsonb_build_object('title',h.title,'day',h.event_date,'kind',h.kind) order by h.event_date desc) from history h where h.id=m.id),'[]'),
    'sent',coalesce((select jsonb_agg(event_id) from jetuna_private.crm_invites where member_id=m.id),'[]')) order by m.nickname,m.id)
    from members m),'[]'),
    'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'day',event_date) order by event_date) from mine where status='active' and event_date>=today),'[]'))
  );
 end if;
 raise invalid_parameter_value;
end $$;
create function public.audience_crm(op text,args jsonb) returns jsonb
language sql security invoker set search_path='' as $$select jetuna_private.audience_crm(op,args)$$;
revoke all on function public.audience_crm(text,jsonb),jetuna_private.audience_crm(text,jsonb) from public,anon;
grant execute on function public.audience_crm(text,jsonb),jetuna_private.audience_crm(text,jsonb) to authenticated;
commit;
