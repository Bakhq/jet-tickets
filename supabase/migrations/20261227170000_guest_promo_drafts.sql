begin;
create table public.event_outreach_drafts(
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 owner_id uuid not null default auth.uid(),
 kind text not null check(kind in ('guest','percent','rub')),
 label text not null check(label=btrim(label) and length(label) between 1 and 80 and label !~ '[[:cntrl:]]'),
 amount integer,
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
commit;
