do $$
declare a uuid; b uuid; e uuid; t uuid;
begin
 select id,organizer_id into e,a from events limit 1;
 select id into b from profiles where id<>a limit 1;
 select id into t from ticket_tiers where event_id=e;
 assert not has_function_privilege('anon','public.organizer_capacity(uuid,int,int)','execute');
 perform set_config('test.uid',b::text,true);
 assert organizer_capacity(t,40,60)='unavailable';
 perform set_config('test.uid',a::text,true);
 assert organizer_capacity(t,40,0)='invalid';
 assert organizer_capacity(t,40,60)='saved';
 assert organizer_capacity(t,40,70)='stale';
 assert (select capacity=60 and price=2000 from ticket_tiers where id=t);
 assert (select status='active' and moderation_revision=1 from events where id=e);
 insert into order_items values(t);
 assert organizer_capacity(t,60,30)='locked';
end $$;
