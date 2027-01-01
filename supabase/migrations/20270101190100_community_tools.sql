begin;
create table jetuna_private.event_plans(
 event_id uuid references public.events on delete cascade,
 member uuid references auth.users on delete cascade,
 plan text not null check(plan in ('going','company')),
 primary key(event_id,member)
);
-- Operator grants access only to the verified event at this venue.
create table jetuna_private.venue_team(
 member uuid references auth.users on delete cascade,
 event_id uuid references public.events on delete cascade,
 capacity integer check(capacity between 1 and 1000000),
 ready boolean not null default false,
 primary key(member,event_id)
);
create table jetuna_private.partner_rules(
 event_id uuid references public.events on delete cascade,
 owner_id uuid references auth.users on delete cascade,
 threshold integer not null check(threshold between 1 and 100000),
 bonus integer not null check(bonus between 0 and 1000000),
 primary key(event_id,owner_id)
);
alter table jetuna_private.event_plans enable row level security;
alter table jetuna_private.venue_team enable row level security;
alter table jetuna_private.partner_rules enable row level security;
revoke all on jetuna_private.event_plans,jetuna_private.venue_team,jetuna_private.partner_rules from public,anon,authenticated;

create function public.event_plan(target uuid, choice text default 'read') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege;end if;
 if choice='clear' then delete from jetuna_private.event_plans where event_id=target and member=u;
 elsif not exists(select from public.events where id=target and status='active' and event_date>=(now() at time zone 'Europe/Moscow')::date) then raise insufficient_privilege;
 elsif choice in ('going','company') then
 insert into jetuna_private.event_plans values(target,u,choice)
 on conflict(event_id,member) do update set plan=excluded.plan;
 elsif choice is distinct from 'read' then raise invalid_parameter_value;
 end if;
 return (select jsonb_build_object('mine',max(plan) filter(where member=u),'total',count(*),'company',count(*) filter(where plan='company'))
 from jetuna_private.event_plans where event_id=target and exists(select from public.events where id=target and status='active'));
end $$;

create function public.venue_desk(target uuid default null,seats integer default null,confirmed boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege;end if;
 if target is not null then
 update jetuna_private.venue_team m set capacity=seats,ready=confirmed
 where m.member=u and m.event_id=target and exists(select from public.events where id=target and status='active');
 if not found then raise insufficient_privilege;end if;
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.venue,'address',e.address,'city',e.city,
 'title',e.title,'day',e.event_date,'time',e.event_time,'capacity',m.capacity,'ready',m.ready,
 'interest',(select count(*) from jetuna_private.event_plans where event_id=e.id))
 order by e.event_date,e.event_time),'[]'::jsonb)
 from jetuna_private.venue_team m join public.events e on e.id=m.event_id
 where m.member=u and e.status='active' and e.event_date>=(now() at time zone 'Europe/Moscow')::date);
end $$;

create function public.partner_estimate(target uuid,goal integer default null,reward integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n integer:=1; amount integer:=0;
begin
 if u is null or auth.jwt()->>'is_anonymous' is distinct from 'false' or not exists(select from public.events where id=target and organizer_id=u) then raise insufficient_privilege;end if;
 if goal is not null then
 insert into jetuna_private.partner_rules values(target,u,goal,reward)
 on conflict(event_id,owner_id) do update set threshold=excluded.threshold,bonus=excluded.bonus;
 end if;
 select threshold,bonus into n,amount from jetuna_private.partner_rules where event_id=target and owner_id=u;
 n:=coalesce(n,1);amount:=coalesce(amount,0);
 return jsonb_build_object('goal',n,'reward',amount,'rows',(
 select coalesce(jsonb_agg(jsonb_build_object('code',label,'buyers',buyers,'estimate',(buyers/n)*amount) order by buyers desc,label),'[]'::jsonb)
 from (select d.id,d.label,count(distinct o.user_id) buyers from public.event_outreach_drafts d
 left join jetuna_private.promo_uses p on p.promo_id=d.id
 left join public.orders o on o.id=p.order_id and o.event_id=target and o.user_id=p.buyer and o.status='paid' and o.payment_provider='manual_sbp' and o.user_id<>u
 where d.event_id=target and d.owner_id=u and d.label like 'REF-%' and d.kind in ('rub','percent') group by d.id,d.label) q));
end $$;
revoke all on function public.event_plan(uuid,text), public.venue_desk(uuid,integer,boolean), public.partner_estimate(uuid,integer,integer) from public,anon;
grant execute on function public.event_plan(uuid,text), public.venue_desk(uuid,integer,boolean), public.partner_estimate(uuid,integer,integer) to authenticated;
create or replace function public.audience_feedback(action text, target uuid default null, rating int default null, message text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); eligible boolean; result jsonb;
begin
 if action='list' then
  return (select jsonb_build_object('count',count(*),'average',round(avg(stars),1),'rows',coalesce(jsonb_agg(jsonb_build_object('stars',stars,'note',note,'scanned',scanned) order by created desc) filter(where rn<=30),'[]'::jsonb))
  from (select r.*,exists(select from public.orders o where o.event_id=r.event_id and o.user_id=r.author and o.status='paid' and o.payment_provider='manual_sbp' and o.checked_in_at is not null) scanned,row_number() over(order by r.created desc) rn from jetuna_private.audience_reviews r join public.events e on e.id=r.event_id where r.event_id=target and e.status='active' and e.event_date<(now() at time zone 'Europe/Moscow')::date and r.state='published') v);
 end if;
 if u is null or auth.jwt()->>'is_anonymous' is distinct from 'false' then raise insufficient_privilege;end if;
 if action='updates' then
  return (select coalesce(jsonb_agg(t),'[]') from (select r.id,r.state,e.title,e.slug,r.decided from jetuna_private.audience_reviews r join public.events e on e.id=r.event_id where r.author=u and r.decided is not null order by r.decided desc limit 25) t);
 end if;
 if action in ('queue','publish','reject','published') then
  if auth.jwt()->>'aal' is distinct from 'aal2' or not exists(select from public.profiles where id=u and is_admin) then raise insufficient_privilege;end if;
  if action in ('queue','published') then
   return (select coalesce(jsonb_agg(t),'[]') from (select r.id,r.stars,r.note,e.title from jetuna_private.audience_reviews r join public.events e on e.id=r.event_id where r.state=case when action='queue' then 'pending' else 'published' end order by r.created limit 100) t);
  end if;
  update jetuna_private.audience_reviews set state=case when action='publish' then 'published' else 'rejected' end,decided=now() where id=target and (state='pending' or (action='reject' and state='published'));
  if not found then raise exception 'refresh';end if;return 'true';
 end if;
 select exists(select from public.events e where e.id=target and e.status='active' and e.organizer_id<>u and e.event_date<(now() at time zone 'Europe/Moscow')::date and
 (exists(select from public.orders o where o.user_id=u and o.event_id=e.id and o.status='paid' and o.payment_provider='manual_sbp') or exists(select from public.event_registrations a where a.user_id=u and a.event_id=e.id))) into eligible;
 if action='mine' then
  return jsonb_build_object('eligible',eligible,'state',(select state from jetuna_private.audience_reviews where author=u and event_id=target));
 end if;
 if action='submit' and eligible then
  insert into jetuna_private.audience_reviews(event_id,author,stars,note) values(target,u,rating,btrim(message))
  on conflict(event_id,author) do update set stars=excluded.stars,note=excluded.note,created=now(),state='pending',decided=null where audience_reviews.state='rejected';
  if not found then raise exception 'already submitted';end if;
  return 'true';
 end if;
 raise insufficient_privilege;
end $$;

commit;
