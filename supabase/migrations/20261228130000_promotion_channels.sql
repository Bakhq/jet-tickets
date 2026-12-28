begin;
alter table jetuna_private.channel_views drop constraint channel_views_source_check,
 add constraint channel_views_source_check check (source in ('telegram','whatsapp','instagram','vk','print','email','partner'));
CREATE OR REPLACE FUNCTION jetuna_private.record_channel_view(p_event_id uuid, p_source text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_source is null or p_source not in ('telegram','whatsapp','instagram','vk','print','email','partner') then raise invalid_parameter_value; end if;
 perform 1 from public.events where id=p_event_id and status='active' for share;
 if not found then return; end if;
 perform jetuna_private.record_event_view(p_event_id);
 insert into jetuna_private.channel_views as counts(event_id,day,source)
 values(p_event_id,(now() at time zone 'Europe/Moscow')::date,p_source)
 on conflict(event_id,day,source) do update set views=counts.views+1;
end $function$
;
commit;
