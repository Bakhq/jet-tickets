-- V5.8: read-only aggregate analytics. Does not change events, moderation, or orders.
-- Apply only after owner approves release. No new public tables or identity data.
create function jetuna_private.workspace_analytics(p_days integer, p_admin boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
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
end $$;
revoke all on function jetuna_private.workspace_analytics(integer,boolean) from public,anon,authenticated;
grant execute on function jetuna_private.workspace_analytics(integer,boolean) to authenticated;
create function public.workspace_analytics(p_days integer,p_admin boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jetuna_private.workspace_analytics(p_days,p_admin)
$$;
revoke all on function public.workspace_analytics(integer,boolean) from public,anon,authenticated;
grant execute on function public.workspace_analytics(integer,boolean) to authenticated;
