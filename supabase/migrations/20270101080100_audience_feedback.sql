create table jetuna_private.audience_reviews (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.events(id) on delete cascade,
 author uuid not null references auth.users(id) on delete cascade,
 stars smallint not null check(stars between 1 and 5),
 note text not null check(char_length(note) between 3 and 600),
 state text not null default 'pending' check(state in ('pending','published','rejected')),
 created timestamptz not null default now(), decided timestamptz,
 unique(event_id,author)
);
alter table jetuna_private.audience_reviews enable row level security;
revoke all on jetuna_private.audience_reviews from public,anon,authenticated;
create index audience_reviews_state on jetuna_private.audience_reviews(state,created);
create function public.audience_feedback(action text, target uuid default null, rating int default null, message text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); eligible boolean; result jsonb;
begin
 if action='list' then
  return (select jsonb_build_object('count',count(*),'average',round(avg(stars),1),'rows',coalesce(jsonb_agg(jsonb_build_object('stars',stars,'note',note) order by created desc) filter(where rn<=30),'[]'::jsonb))
  from (select r.*,row_number() over(order by r.created desc) rn from jetuna_private.audience_reviews r join public.events e on e.id=r.event_id where r.event_id=target and e.status='active' and e.event_date<(now() at time zone 'Europe/Moscow')::date and r.state='published') v);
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
 (exists(select from public.orders o where o.user_id=u and o.event_id=e.id and o.status='paid') or exists(select from public.event_registrations a where a.user_id=u and a.event_id=e.id))) into eligible;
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
revoke all on function public.audience_feedback(text,uuid,int,text) from public;
grant execute on function public.audience_feedback(text,uuid,int,text) to anon,authenticated;
create function jetuna_private.certificate_limits() returns trigger language plpgsql set search_path='' as $$
begin
 if new.kind<>'guest' and new.label ~ '^GIFT-[A-F0-9]{24}$' then
   if new.kind<>'rub' or (tg_op='UPDATE' and (new.amount is distinct from old.amount or new.promo_limit is distinct from 1 or new.buyer_limit is distinct from 1)) then raise exception 'fixed certificate';end if;
   new.promo_limit:=1;new.buyer_limit:=1;
 end if;
 return new;
end $$;
create trigger certificate_limits before insert or update on public.event_outreach_drafts for each row execute function jetuna_private.certificate_limits();