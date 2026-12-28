begin;
create table jetuna_private.loyalty_rules(
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 enabled boolean not null, silver int not null check(silver between 1 and 99999),
 gold int not null check(gold>silver and gold<=100000),
 silver_pct int not null check(silver_pct between 1 and 49),
 gold_pct int not null check(gold_pct>silver_pct and gold_pct<=50)
);
create table jetuna_private.loyalty_cards(
 code uuid primary key default gen_random_uuid(),
 owner_id uuid not null references jetuna_private.loyalty_rules on delete cascade,
 buyer uuid not null references public.profiles(id) on delete cascade,
 sponsor uuid references jetuna_private.loyalty_cards(code) on delete set null,
 joined timestamptz not null default clock_timestamp(),
 unique(owner_id,buyer), check(owner_id<>buyer)
);
create index loyalty_sponsors on jetuna_private.loyalty_cards(sponsor);
create index loyalty_buyers on jetuna_private.loyalty_cards(buyer);
alter table jetuna_private.loyalty_rules enable row level security;
alter table jetuna_private.loyalty_cards enable row level security;
revoke all on jetuna_private.loyalty_rules,jetuna_private.loyalty_cards from public,anon,authenticated;

create function jetuna_private.loyalty(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 org uuid:=(args->>'owner')::uuid;
 target uuid:=(args->>'event')::uuid;
 ref uuid:=(args->>'ref')::uuid;
 rules jetuna_private.loyalty_rules%rowtype;
 card jetuna_private.loyalty_cards%rowtype;
 snapshot jsonb;
 visits int; friends int; points int; pct int; saving bigint;
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 if op in ('settings','save') then
  if not exists(select from public.profiles where id=actor and role='organizer') then raise insufficient_privilege; end if;
  if op='save' then
   insert into jetuna_private.loyalty_rules values(actor,args->'enabled'='true',(args->>'silver')::int,(args->>'gold')::int,
    (args->>'silver_pct')::int,(args->>'gold_pct')::int)
   on conflict(owner_id) do update set enabled=excluded.enabled,silver=excluded.silver,gold=excluded.gold,
    silver_pct=excluded.silver_pct,gold_pct=excluded.gold_pct;
  end if;
  return coalesce((select to_jsonb(r) from jetuna_private.loyalty_rules r where owner_id=actor),
    '{"enabled":false,"silver":200,"gold":500,"silver_pct":5,"gold_pct":10}');
 elsif op='owners' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.owner_id,'name',case when p.published then p.display_name end))
   from jetuna_private.loyalty_cards c left join public.organizer_public_profiles p on p.organizer_id=c.owner_id where c.buyer=actor),'[]');
 elsif op='leave' then
  delete from jetuna_private.loyalty_cards where owner_id=org and buyer=actor;
  return 'true';
 elsif op='apply' then
  select organizer_id into org from public.events where id=target and status='active' and holds_enabled for update;
  if not found then raise insufficient_privilege; end if;
  snapshot:=jetuna_private.ticket_hold(target,'status','{}');
  if snapshot->>'state' is distinct from 'held' or snapshot->>'id' is distinct from args->>'hold' or snapshot->>'promo' is not null
    then raise invalid_parameter_value; end if;
 elsif op is null or op not in ('card','join') then raise invalid_parameter_value;
 end if;
 select * into rules from jetuna_private.loyalty_rules where owner_id=org and enabled for share;
 if not found then return '{"enabled":false}'; end if;
 if op='join' then
  if not exists(select from public.organizer_public_profiles where organizer_id=org and published)
    or (ref is not null and not exists(select from jetuna_private.loyalty_cards where code=ref and owner_id=org and buyer<>actor))
   then raise insufficient_privilege; end if;
  insert into jetuna_private.loyalty_cards(owner_id,buyer,sponsor) values(org,actor,ref) on conflict(owner_id,buyer) do nothing;
 end if;
 select * into card from jetuna_private.loyalty_cards where owner_id=org and buyer=actor for share;
 if not found then return to_jsonb(rules); end if;
 select count(distinct o.event_id) into visits from public.orders o join public.events e on e.id=o.event_id
  where e.organizer_id=org and o.user_id=actor and o.status='paid' and o.checked_in_at>=card.joined;
 select count(*) into friends from jetuna_private.loyalty_cards f where f.sponsor=card.code and f.owner_id=org
  and exists(select from public.orders o join public.events e on e.id=o.event_id where e.organizer_id=org and o.user_id=f.buyer
    and o.status='paid' and o.checked_in_at>=f.joined);
 points:=visits*100+friends*50;
 pct:=case when points>=rules.gold then rules.gold_pct when points>=rules.silver then rules.silver_pct else 0 end;
 if op='apply' then
  if pct=0 then return '{"pct":0}'; end if;
  select floor(sum(unit_price)::numeric*pct/100) into saving from jetuna_private.held_units where hold_id=(args->>'hold')::uuid;
  if saving is null or saving<1 then raise invalid_parameter_value; end if;
  update jetuna_private.ticket_holds set discount=saving,promo='Карта '||pct||'%'
   where id=(args->>'hold')::uuid and buyer=actor and event_id=target and expires>clock_timestamp() and promo is null and promo_id is null;
  if not found then raise invalid_parameter_value; end if;
  return jsonb_build_object('applied',true);
 end if;
 return to_jsonb(rules)||jsonb_build_object('code',card.code,'visits',visits,'friends',friends,'points',points,'pct',pct);
end $$;
create function public.loyalty(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select jetuna_private.loyalty(op,args)
$$;
revoke all on function public.loyalty(text,jsonb),jetuna_private.loyalty(text,jsonb) from public,anon;
grant execute on function public.loyalty(text,jsonb),jetuna_private.loyalty(text,jsonb) to authenticated;
commit;
