begin;
create function jetuna_private.participant_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege; end if;
 return (
 with owned as (
  select id,title,event_date from public.events where organizer_id=actor
 ), entries as (
  select e.id as event_id,e.title,e.event_date,'order' as source,o.buyer_name as label,
   o.order_number as reference,o.created_at as recorded,o.checked_in_at as entered,o.status::text as state,
   'order:'||coalesce(o.user_id,o.id)::text as identity_key,
   (select sum(i.qty) from public.order_items i where i.order_id=o.id) as quantity
  from owned e join public.orders o on o.event_id=e.id where o.status in ('paid','refund_requested','refunded')
  union all
  select e.id,e.title,e.event_date,'guest',g.label,null,g.created_at,g.admitted_at,'invited','guest:'||g.id::text,1
  from owned e join public.event_outreach_drafts g on g.event_id=e.id where g.kind='guest' and g.owner_id=actor
  union all
  select e.id,e.title,e.event_date,'free',null,null,r.created_at,null,'registered','free:'||r.user_id::text,1
  from owned e join public.event_registrations r on r.event_id=e.id
 )
 select coalesce(jsonb_agg((to_jsonb(x)-'identity_key')||jsonb_build_object('person',
  left(md5(actor::text||':'||x.identity_key),16)) order by x.event_date desc,x.recorded desc),'[]'::jsonb) from entries x
 );
end $$;
create function public.participant_list() returns jsonb
language sql stable security invoker set search_path='' as $$select jetuna_private.participant_list()$$;
revoke all on function public.participant_list(),jetuna_private.participant_list() from public,anon;
grant execute on function public.participant_list(),jetuna_private.participant_list() to authenticated;
commit;
