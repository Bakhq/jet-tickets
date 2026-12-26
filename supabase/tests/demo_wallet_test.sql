do $$
declare
 a uuid; b uuid; e uuid; t uuid; link uuid; code uuid; item jsonb;
begin
 select id,organizer_id into e,a from events limit 1;
 select id into b from profiles where id<>a limit 1;
 select id into t from ticket_tiers where event_id=e;
 assert not has_table_privilege('authenticated','public.demo_gifts','select');
 assert not has_function_privilege('anon','public.demo_wallet(text,uuid,uuid,text,text)','execute');
 perform set_config('test.uid',a::text,true);
 link:=(demo_wallet('issue',null,t,'Лола','Привет')->>'invitation')::uuid;
 assert link is not null;
 perform set_config('test.uid',b::text,true);
 assert demo_wallet('list')='[]';
 assert demo_wallet('claim',link)->>'status'='claimed';
 item:=demo_wallet('list')->0;
 code:=(item->>'code')::uuid;
 assert code<>link and item->>'message'='Привет';
 assert demo_wallet('scan',code,e)->>'status'='not_found';
 perform set_config('test.uid',a::text,true);
 assert demo_wallet('claim',link)->>'status'='not_found';
 assert demo_wallet('list')->0->>'code' is null;
 assert demo_wallet('cancel',(item->>'id')::uuid)->>'status'='not_found';
 assert demo_wallet('scan',code,gen_random_uuid())->>'status'='not_found';
 assert demo_wallet('scan',code,e)->>'status'='ok';
 assert demo_wallet('scan',code,e)->>'status'='already_checked_in';
 assert demo_wallet('list')->0->>'status'='used';
 link:=(demo_wallet('issue',null,t,'Лола','')->>'invitation')::uuid;
 assert demo_wallet('claim',link)->>'status'='claimed';
 select x into item from jsonb_array_elements(demo_wallet('list')) x where x->>'status'='active';
 assert demo_wallet('cancel',(item->>'id')::uuid)->>'status'='cancelled';
 assert demo_wallet('scan',(item->>'code')::uuid,e)->>'status'='cancelled';
end $$;
