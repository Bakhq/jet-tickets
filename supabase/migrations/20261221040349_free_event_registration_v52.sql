-- V5.2: additive only. Existing events default to closed registration.
-- Apply before deploying the frontend. Never remove payment maintenance policies.
alter table public.events
  add column free_registration_enabled boolean not null default false;

create table public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_registrations_user_idx on public.event_registrations(user_id);
alter table public.event_registrations enable row level security;
revoke all on public.event_registrations from public, anon, authenticated;
grant select, delete on public.event_registrations to authenticated;
grant insert (event_id) on public.event_registrations to authenticated;

create policy registration_read_own_or_organizer
  on public.event_registrations for select to authenticated
  using (
    not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false)
    and (
      user_id = (select auth.uid())
      or exists (select 1 from public.events e
        where e.id = event_id and e.organizer_id = (select auth.uid()))
    )
  );

create policy registration_insert_own_open_event
  on public.event_registrations for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false)
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'active'
        and e.free_registration_enabled
        and e.event_date >= (now() at time zone 'Europe/Moscow')::date
    )
  );

create policy registration_cancel_own
  on public.event_registrations for delete to authenticated
  using (
    user_id = (select auth.uid())
    and not coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false)
  );
