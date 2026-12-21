-- Additive; no changes to moderation, orders, previous subscriptions or events.
create table public.artist_follows (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 artist_slug text not null references public.artists(slug) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,artist_slug)
);
create index artist_follows_artist_idx on public.artist_follows(artist_slug);
create table public.event_notification_reads (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 revision bigint not null check(revision>=0),
 primary key(user_id,event_id,revision)
);
create index event_notification_reads_event_idx on public.event_notification_reads(event_id);
alter table public.artist_follows enable row level security;
alter table public.event_notification_reads enable row level security;
revoke all on public.artist_follows,public.event_notification_reads from public,anon,authenticated;
grant select,delete,insert(artist_slug) on public.artist_follows to authenticated;
grant select,insert(event_id,revision) on public.event_notification_reads to authenticated;
create policy artist_follows_select on public.artist_follows for select to authenticated using (user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy artist_follows_delete on public.artist_follows for delete to authenticated using (user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy artist_follows_insert on public.artist_follows for insert to authenticated with check (
 user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.artists a where a.slug=artist_slug and a.published)
);
create policy notification_reads_select on public.event_notification_reads for select to authenticated using (user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy notification_reads_insert on public.event_notification_reads for insert to authenticated with check (
 user_id=(select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)
 and exists(select 1 from public.events e where e.id=event_id and e.status='active' and e.moderation_revision=revision
   and e.event_date >= (now() at time zone 'Europe/Moscow')::date
   and (exists(select 1 from public.artist_events ae join public.artists a on a.slug=ae.artist_slug and a.published join public.artist_follows f on f.artist_slug=a.slug and f.user_id=(select auth.uid()) where ae.event_id=e.id)
   or exists(select 1 from public.organizer_follows f join public.organizer_public_profiles p on p.organizer_id=f.organizer_id and p.published where f.user_id=(select auth.uid()) and f.organizer_id=e.organizer_id)))
);
