-- Disposable database ONLY. Reproduces relevant live policies and function
-- logic with synthetic accounts, events and orders; never use on production.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA jetuna_private;
GRANT USAGE ON SCHEMA public, auth, jetuna_private TO anon, authenticated;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb
$$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(auth.jwt()->>'sub','')::uuid
$$;
CREATE TABLE auth.mfa_factors(user_id uuid, status text, factor_type text);
CREATE TABLE public.profiles (id uuid PRIMARY KEY, role text NOT NULL, is_admin boolean NOT NULL DEFAULT false);
CREATE TABLE public.jetuna_release_flags(id boolean PRIMARY KEY DEFAULT true, moderation_enabled boolean NOT NULL);
CREATE TABLE public.events (
 id uuid PRIMARY KEY, organizer_id uuid NOT NULL, slug text NOT NULL, title text NOT NULL,
 status text NOT NULL, moderation_note text NOT NULL DEFAULT '', moderation_revision integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), event_date date NOT NULL DEFAULT current_date,
 city text DEFAULT 'Москва', free_registration_enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE public.artists(slug text PRIMARY KEY, published boolean NOT NULL);
CREATE TABLE public.artist_events(artist_slug text, event_id uuid);
CREATE TABLE public.organizer_review_requests(organizer_id uuid, status text);
CREATE TABLE public.orders(id uuid PRIMARY KEY, user_id uuid, event_id uuid);
CREATE TABLE public.order_items(id uuid PRIMARY KEY, order_id uuid);
CREATE TABLE public.ticket_tiers(id uuid PRIMARY KEY, event_id uuid, sold integer DEFAULT 0, price integer DEFAULT 1500);
CREATE TABLE public.event_favorites(event_id uuid);
CREATE TABLE public.event_registrations(event_id uuid);
CREATE TABLE jetuna_private.event_daily_views(event_id uuid, day date, views bigint);
GRANT SELECT ON public.profiles,public.jetuna_release_flags TO anon,authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events,public.artists,public.artist_events,public.organizer_review_requests TO anon,authenticated;
GRANT ALL ON public.orders,public.order_items,public.ticket_tiers TO anon,authenticated;

INSERT INTO public.profiles VALUES
 ('10000000-0000-4000-8000-000000000001','buyer',true),
 ('10000000-0000-4000-8000-000000000002','organizer',false),
 ('10000000-0000-4000-8000-000000000003','buyer',false),
 ('10000000-0000-4000-8000-000000000004','buyer',false);
INSERT INTO public.jetuna_release_flags VALUES (true,true);
INSERT INTO public.events(id,organizer_id,slug,title,status) VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','public-event','Public event','active'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','pending-event','Pending event','pending_review'),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','draft-event','Draft event','draft');
INSERT INTO public.artists VALUES ('public-artist',true),('private-artist',false);
INSERT INTO public.artist_events VALUES ('public-artist','20000000-0000-4000-8000-000000000001'),('private-artist','20000000-0000-4000-8000-000000000002');
INSERT INTO public.organizer_review_requests VALUES ('10000000-0000-4000-8000-000000000002','pending');
INSERT INTO public.orders VALUES
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001'),
 ('30000000-0000-4000-8000-000000000002',null,'20000000-0000-4000-8000-000000000001');
INSERT INTO public.order_items VALUES ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
INSERT INTO public.ticket_tiers(id,event_id) VALUES
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003');

ALTER TABLE public."artist_events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artist_events_admin_delete" ON public."artist_events" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."artist_events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artist_events_admin_insert" ON public."artist_events" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."artist_events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artist_events_read" ON public."artist_events" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin))) OR ((EXISTS ( SELECT 1
   FROM artists a
  WHERE ((a.slug = artist_events.artist_slug) AND a.published))) AND (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = artist_events.event_id) AND (e.status = 'active'::text)))))));
ALTER TABLE public."artists" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artists_admin_insert" ON public."artists" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."artists" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artists_admin_update" ON public."artists" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin))))) WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."artists" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "artists_read" ON public."artists" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ((published OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events: organizer can insert own" ON public."events" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((auth.uid() = organizer_id));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events: organizer can read own" ON public."events" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = organizer_id));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events: organizer can update own" ON public."events" AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((auth.uid() = organizer_id)) WITH CHECK ((auth.uid() = organizer_id));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events: public can read active" ON public."events" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((status = 'active'::text));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_editor_read" ON public."events" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_editor_update" ON public."events" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin))))) WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_moderation_insert_guard" ON public."events" AS RESTRICTIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR profiles.is_admin)))))));
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_moderation_update_guard" ON public."events" AS RESTRICTIVE FOR UPDATE TO "anon", "authenticated" USING (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR profiles.is_admin))))))) WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR ((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND ((profiles.role = 'organizer'::text) OR profiles.is_admin)))))));
ALTER TABLE public."jetuna_release_flags" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flags_public_read" ON public."jetuna_release_flags" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING (true);
ALTER TABLE public."order_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "checkout_items_maintenance_block" ON public."order_items" AS RESTRICTIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (false);
ALTER TABLE public."order_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_items: insert alongside a fresh order" ON public."order_items" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND ((o.user_id IS NULL) OR (o.user_id = auth.uid()))))));
ALTER TABLE public."order_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_items: read via order visibility" ON public."order_items" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND ((o.user_id = auth.uid()) OR (o.user_id IS NULL) OR (EXISTS ( SELECT 1
           FROM events e
          WHERE ((e.id = o.event_id) AND (e.organizer_id = auth.uid())))))))));
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "checkout_maintenance_block" ON public."orders" AS RESTRICTIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (false);
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders: anyone can create their own order" ON public."orders" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK (((user_id IS NULL) OR (user_id = auth.uid())));
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders: buyer can read own" ON public."orders" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((user_id = auth.uid()));
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders: buyer can read own pending order right after insert" ON public."orders" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((user_id IS NULL));
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders: organizer can read for own events" ON public."orders" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = orders.event_id) AND (e.organizer_id = auth.uid())))));
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_guest_privacy" ON public."orders" AS RESTRICTIVE FOR SELECT TO "anon", "authenticated" USING (((user_id IS NOT NULL) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = orders.event_id) AND (e.organizer_id = auth.uid()))))));
ALTER TABLE public."organizer_review_requests" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_decide" ON public."organizer_review_requests" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((status = 'pending'::text) AND (NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin))))) WITH CHECK (((status = ANY (ARRAY['approved'::text, 'rejected'::text])) AND (NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin)))));
ALTER TABLE public."organizer_review_requests" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_read" ON public."organizer_review_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND ((organizer_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND profiles.is_admin))))));
ALTER TABLE public."organizer_review_requests" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_submit" ON public."organizer_review_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((NOT COALESCE(( SELECT ((auth.jwt() ->> 'is_anonymous'::text))::boolean AS bool), false)) AND (organizer_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'organizer'::text))))));
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles: read own" ON public."profiles" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = id));
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles: update own" ON public."profiles" AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers: organizer can read for own events" ON public."ticket_tiers" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = auth.uid())))));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers: organizer can write for own events" ON public."ticket_tiers" AS PERMISSIVE FOR ALL TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = auth.uid())))));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers: public can read for active events" ON public."ticket_tiers" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.status = 'active'::text)))));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers_moderation_delete_guard" ON public."ticket_tiers" AS RESTRICTIVE FOR DELETE TO "anon", "authenticated" USING (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = ( SELECT auth.uid() AS uid)) AND (e.status = 'draft'::text))))));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers_moderation_insert_guard" ON public."ticket_tiers" AS RESTRICTIVE FOR INSERT TO "anon", "authenticated" WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = ( SELECT auth.uid() AS uid)) AND (e.status = 'draft'::text))))));
ALTER TABLE public."ticket_tiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tiers_moderation_update_guard" ON public."ticket_tiers" AS RESTRICTIVE FOR UPDATE TO "anon", "authenticated" USING (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = ( SELECT auth.uid() AS uid)) AND (e.status = 'draft'::text)))))) WITH CHECK (((NOT ( SELECT jetuna_release_flags.moderation_enabled
   FROM jetuna_release_flags
  WHERE jetuna_release_flags.id)) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = ticket_tiers.event_id) AND (e.organizer_id = ( SELECT auth.uid() AS uid)) AND (e.status = 'draft'::text))))));

CREATE OR REPLACE FUNCTION public.jetuna_event_moderation_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;
CREATE TRIGGER test_moderation BEFORE INSERT OR UPDATE ON public.events
 FOR EACH ROW EXECUTE FUNCTION public.jetuna_event_moderation_guard();

CREATE OR REPLACE FUNCTION jetuna_private.admin_platform_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    ((p_admin and p.is_admin) or (not p_admin and p.role='organizer'))) then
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
REVOKE EXECUTE ON FUNCTION jetuna_private.admin_platform_stats() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION jetuna_private.admin_platform_stats() TO authenticated;
REVOKE EXECUTE ON FUNCTION jetuna_private.workspace_analytics(integer,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION jetuna_private.workspace_analytics(integer,boolean) TO authenticated;
CREATE FUNCTION public.admin_platform_stats() RETURNS jsonb LANGUAGE sql SET search_path TO '' AS $$ SELECT jetuna_private.admin_platform_stats() $$;
GRANT EXECUTE ON FUNCTION public.admin_platform_stats() TO authenticated;
