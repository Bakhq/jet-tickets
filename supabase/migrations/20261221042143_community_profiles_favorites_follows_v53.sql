-- Additive community layer; no payment or registration policy changes.
create table public.organizer_public_profiles (
  organizer_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 100),
  bio text not null default '' check (char_length(bio) <= 1500),
  city text not null default '' check (char_length(city) <= 100),
  published boolean not null default false
);
alter table public.organizer_public_profiles enable row level security;
revoke all on public.organizer_public_profiles from public, anon, authenticated;
grant select on public.organizer_public_profiles to anon, authenticated;
grant insert (organizer_id,display_name,bio,city,published), update (display_name,bio,city,published) on public.organizer_public_profiles to authenticated;
create policy organizer_profile_public_read on public.organizer_public_profiles for select to anon,authenticated
  using (published or organizer_id=(select auth.uid()));
create policy organizer_profile_owner_insert on public.organizer_public_profiles for insert to authenticated
  with check (organizer_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and exists(select 1 from public.events e where e.organizer_id=(select auth.uid())));
create policy organizer_profile_owner_update on public.organizer_public_profiles for update to authenticated
  using (organizer_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false))
  with check (organizer_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and exists(select 1 from public.events e where e.organizer_id=(select auth.uid())));

create table public.event_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,event_id)
);
create index event_favorites_event_idx on public.event_favorites(event_id);
alter table public.event_favorites enable row level security;
revoke all on public.event_favorites from public, anon, authenticated;
grant select, delete on public.event_favorites to authenticated;
grant insert(event_id) on public.event_favorites to authenticated;
create policy favorite_owner_read on public.event_favorites for select to authenticated
  using (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy favorite_owner_insert on public.event_favorites for insert to authenticated
  with check (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and exists(select 1 from public.events e where e.id=event_id and e.status='active'));
create policy favorite_owner_delete on public.event_favorites for delete to authenticated
  using (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));

create table public.organizer_follows (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organizer_id uuid not null references public.organizer_public_profiles(organizer_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,organizer_id),
  check (user_id<>organizer_id)
);
create index organizer_follows_organizer_idx on public.organizer_follows(organizer_id);
alter table public.organizer_follows enable row level security;
revoke all on public.organizer_follows from public, anon, authenticated;
grant select, delete on public.organizer_follows to authenticated;
grant insert(organizer_id) on public.organizer_follows to authenticated;
create policy follow_owner_read on public.organizer_follows for select to authenticated
  using (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
create policy follow_owner_insert on public.organizer_follows for insert to authenticated
  with check (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false)
    and exists(select 1 from public.organizer_public_profiles p where p.organizer_id=organizer_follows.organizer_id and p.published));
create policy follow_owner_delete on public.organizer_follows for delete to authenticated
  using (user_id=(select auth.uid()) and not coalesce((select auth.jwt()->>'is_anonymous')::boolean,false));
