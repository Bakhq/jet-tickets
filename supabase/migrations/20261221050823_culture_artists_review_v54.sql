-- Prevent clients from escalating their own role. Existing profile data is unchanged.
revoke update on public.profiles from public, anon, authenticated;
revoke update (id, email, role, is_admin, created_at, full_name, phone, company_name) on public.profiles from public, anon, authenticated;
grant update (full_name,phone,company_name) on public.profiles to authenticated;

create table public.artists (
 slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
 description text not null default '' check (char_length(description)<=3000),
 published boolean not null default false
);
create table public.artist_events (
 artist_slug text not null references public.artists(slug) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 primary key(artist_slug,event_id)
);
create index artist_events_event_idx on public.artist_events(event_id);
create table public.organizer_review_requests (
 id uuid primary key default gen_random_uuid(),
 organizer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 public_name text not null check(char_length(btrim(public_name)) between 2 and 120),
 description text not null check(char_length(btrim(description)) between 10 and 1500),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
create index organizer_review_owner_idx on public.organizer_review_requests(organizer_id,created_at desc);
create unique index organizer_review_pending_idx on public.organizer_review_requests(organizer_id) where status='pending';
alter table public.artists enable row level security;
alter table public.artist_events enable row level security;
alter table public.organizer_review_requests enable row level security;
revoke all on public.artists,public.artist_events,public.organizer_review_requests from public,anon,authenticated;
grant select on public.artists,public.artist_events to anon,authenticated;
grant insert (slug,display_name,description,published),update(display_name,description,published) on public.artists to authenticated;
grant insert(artist_slug,event_id),delete on public.artist_events to authenticated;
grant select,insert(public_name,description),update(status) on public.organizer_review_requests to authenticated;
create policy artists_read on public.artists for select to anon,authenticated using (published or exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
create policy artists_admin_insert on public.artists for insert to authenticated with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
create policy artists_admin_update on public.artists for update to authenticated using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin)) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
create policy artist_events_read on public.artist_events for select to anon,authenticated using (
 exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin) or
 (exists(select 1 from public.artists a where a.slug=artist_slug and a.published) and exists(select 1 from public.events e where e.id=event_id and e.status='active'))
);
create policy artist_events_admin_insert on public.artist_events for insert to authenticated with check(not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
create policy artist_events_admin_delete on public.artist_events for delete to authenticated using(not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
create policy reviews_read on public.organizer_review_requests for select to authenticated using (
 not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (organizer_id=(select auth.uid()) or exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin))
);
create policy reviews_submit on public.organizer_review_requests for insert to authenticated with check (
 not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and organizer_id=(select auth.uid()) and status='pending' and exists(select 1 from public.profiles where id=(select auth.uid()) and role='organizer')
);
create policy reviews_decide on public.organizer_review_requests for update to authenticated using (
 status='pending' and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin)
) with check (status in ('approved','rejected') and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
-- Editorial profile based only on the confirmed public concert. No invented biography.
insert into public.artists(slug,display_name,description,published) values
 ('bakhrom-kodir','Бахром Кодир','На Jetūna — камерный квартирник Бахрома Кодира, вечер памирской поэзии и акустической музыки.',true);
insert into public.artist_events(artist_slug,event_id)
 select 'bakhrom-kodir',id from public.events where slug='bakhrom-kodir-kvartirnik-2027';
