begin;
create function jetuna_private.sales_report(p_days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 last_day date:=(now() at time zone 'Europe/Moscow')::date;
 first_day date:=last_day-p_days+1;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
    or not exists(select from public.profiles where id=actor and role='organizer')
 then raise insufficient_privilege; end if;
 if p_days is null or p_days not in (7,30,90) then raise invalid_parameter_value; end if;
 return (
 with mine as (select id from public.events where organizer_id=actor),
 paid as (
   select o.id,event_id,(created_at at time zone 'Europe/Moscow')::date as day,
     total-coalesce(fee,0) as revenue,checked_in_at is not null as entered
   from public.orders o join mine m on m.id=o.event_id
   where status='paid' and created_at >= (first_day::timestamp at time zone 'Europe/Moscow') and created_at<=now()
 ), daily as (
   select event_id,day,sum(revenue) revenue,count(*) orders,count(*) filter(where entered) checked
   from paid group by event_id,day
 ), tiers as (
   select p.event_id,p.day,i.tier_id,i.tier_name as name,sum(i.qty) qty
   from paid p join public.order_items i on i.order_id=p.id
   group by p.event_id,p.day,i.tier_id,i.tier_name
 ), guests as (
   select event_id,count(*) issued,count(admitted_at) admitted
   from public.event_outreach_drafts g join mine m on m.id=g.event_id
   where owner_id=actor and kind='guest' and invite_token is not null group by event_id
 )
 select jsonb_build_object('start',first_day,'end',last_day,
 'daily',coalesce((select jsonb_agg(d) from daily d),'[]'),
 'tiers',coalesce((select jsonb_agg(t) from tiers t),'[]'),
 'guests',coalesce((select jsonb_agg(g) from guests g),'[]'))
 );
end $$;
create function public.sales_report(p_days integer) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jetuna_private.sales_report(p_days)
$$;
revoke all on function public.sales_report(integer),jetuna_private.sales_report(integer) from public,anon;
grant execute on function public.sales_report(integer),jetuna_private.sales_report(integer) to authenticated;
commit;
