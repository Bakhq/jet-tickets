-- V6.1 Security Shield: administrator AAL2 is REQUIRED server-side.
-- Apply only after the new UI is live and every admin has personally enrolled
-- and verified a TOTP factor. The preflight deliberately aborts otherwise.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE is_admin)
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.is_admin AND NOT EXISTS
      (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=p.id AND f.status='verified' AND f.factor_type='totp'))
 THEN RAISE EXCEPTION 'Admin MFA enrollment required before enforcement' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.jetuna_release_flags WHERE moderation_enabled IS TRUE) THEN
    RAISE EXCEPTION 'Moderation must remain enabled'; END IF;
END $$;

-- Existing permissive public/owner branches remain intact. Only the admin
-- branch of each policy now additionally requires a verified AAL2 claim.
ALTER POLICY "artist_events_admin_delete" ON public."artist_events"
  USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "artist_events_admin_insert" ON public."artist_events"
  WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "artist_events_read" ON public."artist_events"
  USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2')))) OR ((EXISTS ( SELECT 1
   FROM artists a
  WHERE ((a.slug = artist_events.artist_slug) AND a.published))) AND (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = artist_events.event_id) AND (e.status = 'active'::text)))))));

ALTER POLICY "artists_admin_insert" ON public."artists"
  WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "artists_admin_update" ON public."artists"
  USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))
  WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "artists_read" ON public."artists"
  USING ((published OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "events_editor_read" ON public."events"
  USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "events_editor_update" ON public."events"
  USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))
  WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "events_moderation_insert_guard" ON public."events"
  WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))));

ALTER POLICY "events_moderation_update_guard" ON public."events"
  USING (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))))
  WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))));

ALTER POLICY "reviews_decide" ON public."organizer_review_requests"
  USING (((status = 'pending'::text) AND (NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))))
  WITH CHECK (((status = ANY (ARRAY['approved'::text, 'rejected'::text])) AND (NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2'))))));

ALTER POLICY "reviews_read" ON public."organizer_review_requests"
  USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND ((organizer_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.is_admin AND NOT coalesce((SELECT (auth.jwt() ->> 'is_anonymous')::boolean),false) AND coalesce((SELECT auth.jwt() ->> 'aal'), '') = 'aal2')))))));

-- Preserve existing trigger logic and function privileges; tighten the admin branch.
CREATE OR REPLACE FUNCTION public.jetuna_event_moderation_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare editor boolean;
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if not coalesce((select moderation_enabled from public.jetuna_release_flags where id),false) then return new; end if;
 editor:=exists(select 1 from public.profiles where id=auth.uid() and is_admin) and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and coalesce(auth.jwt()->>'aal','')='aal2';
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
end $function$;

CREATE OR REPLACE FUNCTION jetuna_private.admin_platform_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if coalesce(auth.jwt()->>'aal','') <> 'aal2' or auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.profiles where id=auth.uid() and is_admin) then raise exception 'Admin required' using errcode='42501';end if;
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
end $function$;

CREATE OR REPLACE FUNCTION jetuna_private.workspace_analytics(p_days integer, p_admin boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller uuid := auth.uid();
  today date := (now() at time zone 'Europe/Moscow')::date;
  first_day date;
begin
  if caller is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception 'Authenticated account required' using errcode='42501';
  end if;
  if p_admin is null or p_days is null or p_days not in (7,30,90) then
    raise exception 'Invalid analytics scope' using errcode='22023';
  end if;
  if not exists(select 1 from public.profiles p where p.id=caller and
    ((p_admin and p.is_admin and coalesce(auth.jwt()->>'aal','')='aal2') or (not p_admin and p.role='organizer'))) then
    raise exception 'Workspace access denied' using errcode='42501';
  end if;
  first_day := today-p_days+1;
  return (
    with scoped as materialized (
      select e.id,e.slug,e.title,e.event_date,e.city,e.status,e.moderation_note,e.free_registration_enabled
      from public.events e where p_admin or e.organizer_id=caller
    ), daily as (
      select v.event_id,v.day,v.views from jetuna_private.event_daily_views v
      join scoped s on s.id=v.event_id where v.day between first_day and today
    ), event_metrics as (
      select s.*,coalesce((select sum(d.views) from daily d where d.event_id=s.id),0) as views,
        (select count(*) from public.event_favorites f where f.event_id=s.id) as favorites,
        (select count(*) from public.event_registrations r where r.event_id=s.id) as registrations
      from scoped s
    )
    select jsonb_build_object(
      'days',p_days,'start',first_day,'end',today,
      'events',coalesce((select jsonb_agg(to_jsonb(r) order by r.event_date desc nulls last,r.id) from event_metrics r),'[]'::jsonb),
      'daily',coalesce((select jsonb_agg(jsonb_build_object('event_id',d.event_id,'day',d.day,'views',d.views) order by d.day,d.event_id) from daily d),'[]'::jsonb)
    )
  );
end $function$;
COMMIT;
