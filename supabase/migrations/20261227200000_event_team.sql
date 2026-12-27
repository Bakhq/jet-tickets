begin;
create table jetuna_private.event_team(
 event_id uuid references public.events(id) on delete cascade,
 member_id uuid references public.profiles(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 duty text not null check (duty in ('admin','manager','gate')),
 primary key(event_id,member_id),
 check(owner_id<>member_id)
);
create index team_member_events on jetuna_private.event_team(member_id,event_id);
create table jetuna_private.team_log(
 event_id uuid not null references public.events(id) on delete cascade,
 actor uuid not null, action text not null, subject uuid,
 at_time timestamptz not null default clock_timestamp()
);
create index team_log_recent on jetuna_private.team_log(event_id,at_time desc);
alter table jetuna_private.event_team enable row level security;
alter table jetuna_private.team_log enable row level security;
revoke all on jetuna_private.event_team,jetuna_private.team_log from public,anon,authenticated;

create function jetuna_private.team_workspace(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 ev uuid:=(args->>'event')::uuid;
 target uuid:=(args->>'member')::uuid;
 requested text:=args->>'duty';
 owner_id_arg uuid;
 my_duty text;
 result jsonb;
begin
 if me is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 if op='events' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'day',e.event_date,
   'duty',case when e.organizer_id=me then 'owner' else m.duty end) order by e.event_date desc),'[]')
   from public.events e left join jetuna_private.event_team m
   on m.event_id=e.id and m.member_id=me and m.owner_id=e.organizer_id
   where e.organizer_id=me or (m.member_id=me and e.status='active'));
 end if;
 select organizer_id into owner_id_arg from public.events where id=ev and (organizer_id=me or status='active') for share;
 if not found then raise insufficient_privilege; end if;
 if owner_id_arg=me then my_duty:='owner';
 else
  select duty into my_duty from jetuna_private.event_team where event_id=ev and member_id=me and owner_id=owner_id_arg for share;
  if not found then raise insufficient_privilege; end if;
 end if;
 if op in ('assign','remove') then
  if my_duty<>'owner' or target is null or target=me then raise insufficient_privilege; end if;
  if op='assign' then
   insert into jetuna_private.event_team(event_id,member_id,owner_id,duty) values(ev,target,me,requested)
    on conflict(event_id,member_id) do update set duty=excluded.duty,owner_id=excluded.owner_id;
  else
   delete from jetuna_private.event_team where event_id=ev and member_id=target and owner_id=me;
   if not found then raise invalid_parameter_value; end if;
  end if;
  insert into jetuna_private.team_log(event_id,actor,action,subject) values(ev,me,case when op='remove' then op else requested end,target);
  return 'true';
 end if;
 if op is distinct from 'summary' then raise invalid_parameter_value; end if;
 result:=jsonb_build_object('duty',my_duty);
 if my_duty in ('owner','admin','manager') then
  result:=result||(select jsonb_build_object('guests',count(*),'admitted',count(admitted_at))
    from public.event_outreach_drafts where event_id=ev and owner_id=owner_id_arg and kind='guest');
 end if;
 if my_duty='owner' then
  result:=result||jsonb_build_object('members',(select coalesce(jsonb_agg(jsonb_build_object(
   'id',m.member_id,'name',p.full_name,'duty',m.duty)),'[]')
   from jetuna_private.event_team m join public.profiles p on p.id=m.member_id where m.event_id=ev and m.owner_id=me));
 end if;
 if my_duty in ('owner','admin') then
  result:=result||jsonb_build_object('log',(select coalesce(jsonb_agg(to_jsonb(l) order by at_time desc),'[]')
   from (select at_time,action,actor,subject from jetuna_private.team_log where event_id=ev order by at_time desc limit 50) l));
 end if;
 return result;
end $$;
create function public.team_workspace(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select jetuna_private.team_workspace(op,args)
$$;
revoke all on function public.team_workspace(text,jsonb),jetuna_private.team_workspace(text,jsonb) from public,anon;
grant execute on function public.team_workspace(text,jsonb),jetuna_private.team_workspace(text,jsonb) to authenticated;
create or replace function jetuna_private.guest_pass(event_arg uuid,action_arg text,key_arg uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  day_of_event date;
  owner_arg uuid;
  guest public.event_outreach_drafts%rowtype;
begin
  if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
    or action_arg is null or action_arg not in ('issue','inspect','admit')
  then raise insufficient_privilege; end if;
  select event_date,organizer_id into day_of_event,owner_arg from public.events
    where id=event_arg and status='active' for share;
  if owner_arg is distinct from actor then
    if action_arg='issue' then return '{"state":"inactive"}'; end if;
    perform 1 from jetuna_private.event_team where event_id=event_arg and member_id=actor
      and owner_id=owner_arg and duty in ('admin','gate') for share;
    if not found then return '{"state":"inactive"}'; end if;
  end if;
  if not found or day_of_event is null or day_of_event < (now() at time zone 'Europe/Moscow')::date
    then return '{"state":"inactive"}'; end if;
  select * into guest from public.event_outreach_drafts
    where event_id=event_arg and owner_id=owner_arg and kind='guest'
      and case when action_arg='issue' then id=key_arg else invite_token=key_arg end
    for update;
  if not found then return '{"state":"invalid"}'; end if;
  if guest.admitted_at is not null then
    return jsonb_build_object('state','used','label',guest.label);
  end if;
  if action_arg='issue' then
    update public.event_outreach_drafts set invite_token=coalesce(invite_token,gen_random_uuid())
      where id=guest.id returning * into guest;
    return jsonb_build_object('state','issued','token',guest.invite_token,'label',guest.label);
  end if;
  if day_of_event<>(now() at time zone 'Europe/Moscow')::date then return '{"state":"early"}'; end if;
  if action_arg='inspect' then return jsonb_build_object('state','valid','label',guest.label); end if;
  update public.event_outreach_drafts set admitted_at=clock_timestamp() where id=guest.id;
  insert into jetuna_private.team_log(event_id,actor,action,subject) values(event_arg,actor,'admit',guest.id);
  return jsonb_build_object('state','accepted','label',guest.label);
end $$;
commit;
