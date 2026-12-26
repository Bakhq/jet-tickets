do $$
declare a uuid; b uuid; e uuid; t uuid; h jsonb; k uuid;
begin
 select id,organizer_id into e,a from events limit 1;
 select id into b from profiles where id<>a limit 1;
 select id into t from ticket_tiers where event_id=e;
 perform set_config('test.uid',a::text,true);
 assert not has_table_privilege('authenticated','public.demo_holds','select');
 assert not has_function_privilege('anon','public.demo_cart(text,uuid,integer[],text,uuid,numeric)','execute');
 assert demo_cart('reserve',t,'{1,1}','',null,2000)->>'status'='invalid';
 assert demo_cart('reserve',t,'{1}','FAKE',null,2000)->>'status'='promo';
 assert demo_cart('reserve',t,'{1}','',null,100)->>'status'='changed';
 h:=demo_cart('reserve',t,'{1,2}','PAMIR10',null,2000);
 assert (h->>'total')::numeric=3600 and (h->>'seconds')::int between 895 and 900;
 k:=(h->>'id')::uuid;
 perform set_config('test.uid',b::text,true);
 assert demo_cart('reserve',t,'{2}','',null,2000)->>'status'='busy';
 assert demo_cart('confirm',t,reservation=>k)->>'status'='expired';
 perform set_config('test.uid',a::text,true);
 assert demo_cart('confirm',t,reservation=>k)->>'status'='issued';
 assert demo_cart('confirm',t,reservation=>k)->>'status'='expired';
 assert (select count(distinct qr) from demo_gifts where demo_event=e)=2;
 perform set_config('test.uid',b::text,true);
 assert demo_cart('reserve',t,'{1}','',null,2000)->>'status'='busy';
 k:=(demo_cart('reserve',t,'{4}','',null,2000)->>'id')::uuid;
 update demo_holds set expires=now()-interval '1 second' where id=k;
 assert demo_cart('confirm',t,reservation=>k)->>'status'='expired';
 assert demo_cart('reserve',t,'{4}','',null,2000)->>'status'='ready';
end $$;
