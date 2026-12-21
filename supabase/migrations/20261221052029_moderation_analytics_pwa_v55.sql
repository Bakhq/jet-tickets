-- Additive rollout: legacy frontend continues until release activates the flag.
create table public.jetuna_release_flags (
 id boolean primary key default true check(id),
 moderation_enabled boolean not null default false
);
insert into public.jetuna_release_flags default values;
alter table public.jetuna_release_flags enable row level security;
revoke all on public.jetuna_release_flags from public,anon,authenticated;
grant select on public.jetuna_release_flags to anon,authenticated;
create policy flags_public_read on public.jetuna_release_flags for select to anon,authenticated using(true);

alter table public.events drop constraint events_status_check;
alter table public.events add constraint events_status_check check(status in ('draft','active','completed','cancelled','pending_review','rejected'));
alter table public.events add column moderation_note text not null default '' check(char_length(moderation_note)<=1000), add column moderation_revision bigint not null default 0;
create index events_moderation_queue_idx on public.events(created_at,id) where status='pending_review';

create policy events_editor_read on public.events for select to authenticated using (
 not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin)
);
create policy events_editor_update on public.events for update to authenticated using (
 not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin)
) with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and is_admin));
-- Reject anonymous or non-organizer event writes after rollout, including direct API calls.
create policy events_moderation_insert_guard on public.events as restrictive for insert to anon,authenticated with check (
 not (select moderation_enabled from public.jetuna_release_flags where id) or
 (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and (role='organizer' or is_admin)))
);
create policy events_moderation_update_guard on public.events as restrictive for update to anon,authenticated using (
 not (select moderation_enabled from public.jetuna_release_flags where id) or
 (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and (role='organizer' or is_admin)))
) with check (
 not (select moderation_enabled from public.jetuna_release_flags where id) or
 (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and exists(select 1 from public.profiles where id=(select auth.uid()) and (role='organizer' or is_admin)))
);

create function public.jetuna_event_moderation_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare editor boolean;
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if not coalesce((select moderation_enabled from public.jetuna_release_flags where id),false) then return new; end if;
 editor:=exists(select 1 from public.profiles where id=auth.uid() and is_admin) and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false);
 if tg_op='INSERT' then
   if new.status not in ('draft','pending_review') or new.moderation_note<>'' or new.moderation_revision<>0 then raise exception 'Submit events for review' using errcode='42501';end if;
   return new;
 end if;
 if new.id<>old.id or new.organizer_id is distinct from old.organizer_id or new.slug<>old.slug or new.created_at<>old.created_at then raise exception 'Immutable event identity' using errcode='42501';end if;
 if new.moderation_revision<>old.moderation_revision then raise exception 'Revision is server managed' using errcode='42501';end if;
 if editor and old.status='pending_review' and new.status in ('active','rejected') then
   if (to_jsonb(new)-array['status','moderation_note','moderation_revision']) <> (to_jsonb(old)-array['status','moderation_note','moderation_revision']) then raise exception 'Decision cannot edit event content' using errcode='42501';end if;
   if new.status='rejected' and char_length(btrim(new.moderation_note))=0 then raise exception 'Rejection reason required' using errcode='22023';end if;
   if new.status='active' then new.moderation_note:='';end if;
 elsif new.status in ('draft','pending_review','cancelled') and new.organizer_id=auth.uid() then
   if new.moderation_note<>old.moderation_note then raise exception 'Review note is server managed' using errcode='42501';end if;
   new.moderation_note:='';
 else raise exception 'Only an editor may publish a reviewed event' using errcode='42501';
 end if;
 new.moderation_revision:=old.moderation_revision+1;
 return new;
end $$;
revoke all on function public.jetuna_event_moderation_guard() from public,anon,authenticated;
create trigger jetuna_moderation_guard before insert or update on public.events for each row execute function public.jetuna_event_moderation_guard();

-- Prevent changes to prices/tiers from bypassing the review; retain historical sold counts.
create policy tiers_moderation_insert_guard on public.ticket_tiers as restrictive for insert to anon,authenticated with check (
 not (select moderation_enabled from public.jetuna_release_flags where id) or exists(select 1 from public.events e where e.id=event_id and e.organizer_id=(select auth.uid()) and e.status='draft')
);
create policy tiers_moderation_update_guard on public.ticket_tiers as restrictive for update to anon,authenticated using (
 not (select moderation_enabled from public.jetuna_release_flags where id) or exists(select 1 from public.events e where e.id=event_id and e.organizer_id=(select auth.uid()) and e.status='draft')
) with check (
 not (select moderation_enabled from public.jetuna_release_flags where id) or exists(select 1 from public.events e where e.id=event_id and e.organizer_id=(select auth.uid()) and e.status='draft')
);
create policy tiers_moderation_delete_guard on public.ticket_tiers as restrictive for delete to anon,authenticated using (
 not (select moderation_enabled from public.jetuna_release_flags where id) or exists(select 1 from public.events e where e.id=event_id and e.organizer_id=(select auth.uid()) and e.status='draft')
);

-- Close legacy cross-account cover writes now. After activation new cover objects are immutable.
create policy jetuna_cover_owner_insert on storage.objects as restrictive for insert to anon,authenticated with check (
 bucket_id<>'event-covers' or (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false) and (storage.foldername(name))[1]=(select auth.uid())::text)
);
create policy jetuna_cover_owner_update on storage.objects as restrictive for update to anon,authenticated using (
 bucket_id<>'event-covers' or ((storage.foldername(name))[1]=(select auth.uid())::text and not (select moderation_enabled from public.jetuna_release_flags where id))
) with check (
 bucket_id<>'event-covers' or ((storage.foldername(name))[1]=(select auth.uid())::text and not (select moderation_enabled from public.jetuna_release_flags where id))
);
create policy jetuna_cover_owner_delete on storage.objects as restrictive for delete to anon,authenticated using (
 bucket_id<>'event-covers' or ((storage.foldername(name))[1]=(select auth.uid())::text and not (select moderation_enabled from public.jetuna_release_flags where id))
);

-- No personal identifiers or IP addresses are stored. Counters are approximate page opens.
create schema if not exists jetuna_private;
revoke all on schema jetuna_private from public,anon,authenticated;
grant usage on schema jetuna_private to anon,authenticated;
create table jetuna_private.event_daily_views(
 event_id uuid not null references public.events(id) on delete cascade,
 day date not null,
 views bigint not null default 0 check(views>=0),
 primary key(event_id,day)
);
alter table jetuna_private.event_daily_views enable row level security;
revoke all on jetuna_private.event_daily_views from public,anon,authenticated;
create function jetuna_private.record_event_view(p_event_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.events where id=p_event_id and status='active') then return;end if;
 insert into jetuna_private.event_daily_views(event_id,day,views) values(p_event_id,(now() at time zone 'Europe/Moscow')::date,1)
 on conflict(event_id,day) do update set views=jetuna_private.event_daily_views.views+1;
end $$;
revoke all on function jetuna_private.record_event_view(uuid) from public,anon,authenticated;
grant execute on function jetuna_private.record_event_view(uuid) to anon,authenticated;
create function public.record_event_view(p_event_id uuid) returns void language sql security invoker set search_path='' as $$select jetuna_private.record_event_view(p_event_id)$$;
revoke all on function public.record_event_view(uuid) from public,anon,authenticated;
grant execute on function public.record_event_view(uuid) to anon,authenticated;

create function jetuna_private.admin_platform_stats() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.profiles where id=auth.uid() and is_admin) then raise exception 'Admin required' using errcode='42501';end if;
 return jsonb_build_object(
 'active_events',(select count(*) from public.events where status='active' and event_date>=(now() at time zone 'Europe/Moscow')::date),
 'pending_events',(select count(*) from public.events where status='pending_review'),
 'artists',(select count(*) from public.artists where published),
 'pending_organizers',(select count(*) from public.organizer_review_requests where status='pending'),
 'favorites',(select count(*) from public.event_favorites),
 'registrations',(select count(*) from public.event_registrations),
 'views_30d',(select coalesce(sum(views),0) from jetuna_private.event_daily_views where day>=(now() at time zone 'Europe/Moscow')::date-29),
 'top_events',coalesce((select jsonb_agg(to_jsonb(t)) from (select e.slug,e.title,coalesce(v.views,0) views,
 (select count(*) from public.event_favorites f where f.event_id=e.id) favorites,
 (select count(*) from public.event_registrations r where r.event_id=e.id) registrations
 from public.events e left join (select event_id,sum(views) views from jetuna_private.event_daily_views where day>=(now() at time zone 'Europe/Moscow')::date-29 group by event_id) v on v.event_id=e.id
 where e.status='active' order by coalesce(v.views,0) desc,e.title limit 10)t),'[]'::jsonb)
 );
end $$;
revoke all on function jetuna_private.admin_platform_stats() from public,anon,authenticated;
grant execute on function jetuna_private.admin_platform_stats() to authenticated;
create function public.admin_platform_stats() returns jsonb language sql security invoker set search_path='' as $$select jetuna_private.admin_platform_stats()$$;
revoke all on function public.admin_platform_stats() from public,anon,authenticated;
grant execute on function public.admin_platform_stats() to authenticated;
-- Trigger-only helper cannot be invoked through public API; auth trigger remains installed.
revoke execute on function public.handle_new_user() from public,anon,authenticated;
