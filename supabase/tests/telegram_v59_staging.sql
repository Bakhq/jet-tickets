-- STAGING ONLY: use an isolated database with at least one organizer profile.
-- Entire fixture is in one transaction; DO NOT run on the production project.
begin;
do $test$
declare org uuid; ev uuid; hidden uuid; data jsonb; jobs jsonb; result jsonb; chat bigint:=99999900001; upd bigint:=99999910001; t timestamp:=(now() at time zone 'Europe/Moscow')+interval '2 hours';
begin
 select id into strict org from public.profiles where role='organizer' limit 1;
 insert into public.events(slug,organizer_id,title,category,event_date,event_time,city,venue,status) values('v59-staging-active',org,'V59 staging event','Концерт',t::date,t::time,'Москва','Fixture','active') returning id into ev;
 insert into public.events(slug,organizer_id,title,category,event_date,event_time,city,venue,status) values('v59-staging-hidden',org,'V59 hidden event','Концерт',t::date,t::time,'Москва','Fixture','pending_review') returning id into hidden;
 if has_function_privilege('anon','public.telegram_command(bigint,bigint,text,uuid)','execute') or has_function_privilege('authenticated','public.telegram_claim(integer)','execute') or has_table_privilege('authenticated','jetuna_private.telegram_chats','select') then raise exception 'Client can access bot data';end if;
 set local role service_role;
 data:=public.telegram_command(chat,upd,'event',hidden);if data->>'status'<>'unavailable' then raise exception 'Hidden event exposed';end if;
 data:=public.telegram_command(chat,upd+1,'event',ev);if data->>'status'<>'events' then raise exception 'Event unavailable';end if;
 if exists(select 1 from jetuna_private.telegram_chats where chat_id=chat) then raise exception 'Browsing opted user in';end if;
 data:=public.telegram_command(chat,upd+2,'subscribe',null);if data->>'status'<>'subscribed' then raise exception 'Subscribe failed';end if;
 data:=public.telegram_command(chat,upd+3,'remind',ev);if data->>'status'<>'reminded' then raise exception 'Reminder failed';end if;
 data:=public.telegram_command(chat,upd+3,'remind',ev);if data->>'status'<>'duplicate' then raise exception 'Repeated webhook processed';end if;
 jobs:=public.telegram_claim(20);if not exists(select 1 from jsonb_array_elements(jobs) j where j->>'chat_id'=chat::text and j->>'event_id'=ev::text) then raise exception 'Reminder not claimed';end if;
 result:=public.telegram_payload(chat,'reminder',ev,null);if result is null then raise exception 'Missing payload';end if;
 jobs:=public.telegram_claim(20);if exists(select 1 from jsonb_array_elements(jobs) j where j->>'chat_id'=chat::text and j->>'event_id'=ev::text) then raise exception 'Repeated reminder';end if;
 data:=public.telegram_command(chat,upd+4,'stop',null);if data->>'status'<>'stopped' then raise exception 'Unsubscribe failed';end if;
 if public.telegram_payload(chat,'reminder',ev,null) is not null or exists(select 1 from jetuna_private.telegram_chats where chat_id=chat) or exists(select 1 from jetuna_private.telegram_reminders where chat_id=chat) then raise exception 'Unsubscribe did not remove data';end if;
 reset role;
 if not (select moderation_enabled from public.jetuna_release_flags where id) then raise exception 'Moderation disabled';end if;
 if (select count(*) from pg_policies where policyname in ('checkout_maintenance_block','checkout_items_maintenance_block') and permissive='RESTRICTIVE' and with_check='false')<>2 then raise exception 'Checkout block missing';end if;
end $test$;
rollback;
