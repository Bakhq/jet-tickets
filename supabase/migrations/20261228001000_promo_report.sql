begin;
create function jetuna_private.promo_report(event_arg uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.jwt()->>'is_anonymous' is distinct from 'false'
 or not exists(select from public.events where id=event_arg and organizer_id=auth.uid())
 then raise insufficient_privilege; end if;
 return jsonb_build_object('at',statement_timestamp(),'rows',(
 select coalesce(jsonb_agg(jsonb_build_object(
 'code',d.label,'kind',d.kind,'amount',d.amount,'cap',d.promo_limit,'per',d.buyer_limit,
 'starts',d.promo_from,'ends',d.promo_until,'held',h.n,'used',u.n,'saved',u.saved,
 'state',case when not d.promo_active then 'off'
 when d.promo_until<=statement_timestamp() then 'ended'
 when d.promo_from>statement_timestamp() then 'future'
 when h.n+u.n>=d.promo_limit then 'full' else 'on' end
 ) order by u.n desc,d.label),'[]'::jsonb)
 from public.event_outreach_drafts d
 cross join lateral (select count(*) n from jetuna_private.ticket_holds
 where promo_id=d.id and expires>statement_timestamp()) h
 cross join lateral (select count(*) n,coalesce(sum(saving),0) saved from jetuna_private.promo_uses
 where promo_id=d.id) u
 where d.event_id=event_arg and d.owner_id=auth.uid() and d.kind in ('rub','percent')));
end $$;
create function public.promo_report(event_arg uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select jetuna_private.promo_report(event_arg)$$;
revoke all on function public.promo_report(uuid),jetuna_private.promo_report(uuid) from public,anon;
grant execute on function public.promo_report(uuid),jetuna_private.promo_report(uuid) to authenticated;
commit;
