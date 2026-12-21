-- Run on staging after migration (or after authorized production migration).
-- Read-only role simulation: no event/user/order data inserted, changed or deleted.
do $test$
declare org uuid; editor uuid; customer uuid; stats jsonb; expected bigint; actual bigint; days integer;
begin
 select id into strict org from public.profiles where role='organizer' and not is_admin limit 1;
 select id into strict editor from public.profiles where is_admin limit 1;
 select id into customer from public.profiles where role<>'organizer' and not is_admin limit 1;
 select count(*) into expected from public.events where organizer_id=org;
 perform set_config('request.jwt.claim.sub',org::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',org,'role','authenticated','is_anonymous',false)::text,true);
 set local role authenticated;
 foreach days in array array[7,30,90] loop
   stats:=public.workspace_analytics(days,false);
   if jsonb_array_length(stats->'events')<>expected or (stats->>'days')::int<>days then raise exception 'Incorrect organizer scope';end if;
 end loop;
 begin perform public.workspace_analytics(30,true);raise exception 'Organizer got admin scope';exception when insufficient_privilege then null;end;
 begin perform public.workspace_analytics(0,false);raise exception 'Invalid range accepted';exception when invalid_parameter_value then null;end;
 begin perform public.workspace_analytics(null,false);raise exception 'Null range accepted';exception when invalid_parameter_value then null;end;
 begin perform public.workspace_analytics(30,null);raise exception 'Null scope accepted';exception when invalid_parameter_value then null;end;
 reset role;
 if exists(select 1 from jsonb_array_elements(stats->'events') r where not exists(select 1 from public.events e where e.id=(r->>'id')::uuid and e.organizer_id=org)) then raise exception 'Cross-account event leak';end if;
 if exists(select 1 from jsonb_array_elements(stats->'daily') d where not exists(select 1 from public.events e where e.id=(d->>'event_id')::uuid and e.organizer_id=org)) then raise exception 'Cross-account view leak';end if;
 select count(*) into expected from public.events;
 perform set_config('request.jwt.claim.sub',editor::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',editor,'role','authenticated','is_anonymous',false)::text,true);
 set local role authenticated;
 stats:=public.workspace_analytics(30,true);
 if jsonb_array_length(stats->'events')<>expected then raise exception 'Admin scope incomplete';end if;
 reset role;
 select coalesce(sum(views),0) into expected from jetuna_private.event_daily_views where day between (stats->>'start')::date and (stats->>'end')::date;
 select coalesce(sum((d->>'views')::bigint),0) into actual from jsonb_array_elements(stats->'daily') d;
 if actual<>expected then raise exception 'Incorrect view total';end if;
 if customer is not null then
   perform set_config('request.jwt.claim.sub',customer::text,true);
   perform set_config('request.jwt.claims',json_build_object('sub',customer,'role','authenticated','is_anonymous',false)::text,true);
   set local role authenticated;
   begin perform public.workspace_analytics(30,false);raise exception 'Buyer got organizer scope';exception when insufficient_privilege then null;end;
   reset role;
 end if;
 perform set_config('request.jwt.claim.sub',org::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',org,'role','authenticated','is_anonymous',true)::text,true);
 set local role authenticated;
 begin perform public.workspace_analytics(30,false);raise exception 'Anonymous auth got analytics';exception when insufficient_privilege then null;end;
 reset role;
 set local role anon;
 begin perform public.workspace_analytics(30,false);raise exception 'Guest got analytics';exception when insufficient_privilege then null;end;
 reset role;
 if not (select moderation_enabled from public.jetuna_release_flags where id) then raise exception 'Moderation disabled';end if;
end $test$;
select 'Workspace analytics scope, aggregates and moderation verified' result;
