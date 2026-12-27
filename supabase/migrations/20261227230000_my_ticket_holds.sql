begin;
create index ticket_holds_by_buyer on jetuna_private.ticket_holds(buyer,expires);
create function jetuna_private.my_ticket_holds() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'event_id',e.id,'title',e.title,'expires',h.expires,'server_time',statement_timestamp(),
   'qty',items.qty,'subtotal',items.subtotal
 ) order by h.expires),'[]'::jsonb)
 from jetuna_private.ticket_holds h join public.events e on e.id=h.event_id
 cross join lateral (select count(*) qty,sum(unit_price) subtotal
 from jetuna_private.held_units where hold_id=h.id) items
 where h.buyer=auth.uid() and h.expires>statement_timestamp() and items.qty>0
 and coalesce(auth.jwt()->>'is_anonymous','false')='false'
 and e.status='active' and e.holds_enabled
$$;
create function public.my_ticket_holds() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jetuna_private.my_ticket_holds()
$$;
revoke all on function public.my_ticket_holds(),jetuna_private.my_ticket_holds() from public,anon;
grant execute on function public.my_ticket_holds(),jetuna_private.my_ticket_holds() to authenticated;
commit;
