begin;
create table public.event_outreach_drafts(
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 owner_id uuid not null default auth.uid(),
 kind text not null check(kind in ('guest','percent','rub')),
 label text not null check(label=btrim(label) and length(label) between 1 and 80 and label !~ '[[:cntrl:]]'),
 amount integer,
 invite_token uuid unique,
 admitted_at timestamptz,
 created_at timestamptz not null default now(),
 check((kind='guest' and amount is null) or
       (kind in ('percent','rub') and label ~ '^[A-Z0-9_-]{3,30}$' and amount is not null
        and amount between 1 and case when kind='percent' then 100 else 1000000 end))
);
create unique index outreach_code_unique on public.event_outreach_drafts(event_id,label) where kind<>'guest';
create index outreach_owner_event on public.event_outreach_drafts(owner_id,event_id,created_at);
alter table public.event_outreach_drafts enable row level security;
revoke all on public.event_outreach_drafts from public,anon,authenticated;
grant select,delete,insert(event_id,kind,label,amount) on public.event_outreach_drafts to authenticated;
create policy manage_own_drafts on public.event_outreach_drafts for all to authenticated
 using (owner_id=(select auth.uid()) and ((select auth.jwt())->>'is_anonymous')='false'
   and exists(select from public.events e where e.id=event_id and e.organizer_id=(select auth.uid())));
create policy keep_admissions on public.event_outreach_drafts as restrictive for delete
 to authenticated using (admitted_at is null);

create function jetuna_private.guest_pass(event_arg uuid,action_arg text,key_arg uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  day_of_event date;
  guest public.event_outreach_drafts%rowtype;
begin
  if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
    or action_arg is null or action_arg not in ('issue','inspect','admit')
  then raise insufficient_privilege; end if;
  select event_date into day_of_event from public.events
    where id=event_arg and organizer_id=actor and status='active' for share;
  if not found or day_of_event is null or day_of_event < (now() at time zone 'Europe/Moscow')::date
    then return '{"state":"inactive"}'; end if;
  select * into guest from public.event_outreach_drafts
    where event_id=event_arg and owner_id=actor and kind='guest'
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
  return jsonb_build_object('state','accepted','label',guest.label);
end $$;
create function public.guest_pass(event_arg uuid,action_arg text,key_arg uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select jetuna_private.guest_pass(event_arg,action_arg,key_arg)
$$;
revoke all on function public.guest_pass(uuid,text,uuid),jetuna_private.guest_pass(uuid,text,uuid) from public,anon;
grant execute on function public.guest_pass(uuid,text,uuid),jetuna_private.guest_pass(uuid,text,uuid) to authenticated;
commit;
