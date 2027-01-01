CREATE OR REPLACE FUNCTION jetuna_private.guest_pass(event_arg uuid, action_arg text, key_arg uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid:=auth.uid();
  day_of_event date;
  owner_arg uuid;
  ticket public.orders%rowtype;
  guest public.event_outreach_drafts%rowtype;
begin
  if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false'
    or action_arg is null or action_arg not in ('issue','inspect','admit')
  then raise insufficient_privilege; end if;
  select event_date,organizer_id into day_of_event,owner_arg from public.events
    where id=event_arg and status='active' for share;
  if owner_arg is distinct from actor then
    if action_arg='issue' then return '{"state":"inactive"}'; end if;
    perform 1 from jetuna_private.event_team where event_id=event_arg and member_id=actor
      and owner_id=owner_arg and duty in ('admin','gate') for share;
    if not found then return '{"state":"inactive"}'; end if;
  end if;
  if not found or day_of_event is null or day_of_event < (now() at time zone 'Europe/Moscow')::date
    then return '{"state":"inactive"}'; end if;
  select * into guest from public.event_outreach_drafts
    where event_id=event_arg and owner_id=owner_arg and kind='guest'
      and case when action_arg='issue' then id=key_arg else invite_token=key_arg end
    for update;
  if not found then
    if action_arg='issue' then return '{"state":"invalid"}'; end if;
    select o.* into ticket from public.orders o
    where o.id=key_arg and o.event_id=event_arg and o.status='paid'
      and o.payment_provider='manual_sbp'
      and exists(select from jetuna_private.concert_transfer c
        where c.stage='paid' and c.buyer=o.user_id and (c.issued=o.id or o.id=any(c.issued_ids)))
    for update of o;
    if not found then return '{"state":"invalid"}'; end if;
    if ticket.checked_in_at is not null then return '{"state":"used","ticket":true}'; end if;
    if day_of_event<>(now() at time zone 'Europe/Moscow')::date then return '{"state":"early"}'; end if;
    if action_arg='inspect' then
      return jsonb_build_object('state','valid','ticket',true,'label','№ '||ticket.order_number);
    end if;
    update public.orders set checked_in_at=clock_timestamp(),checked_in_by=actor
      where id=ticket.id and status='paid' and checked_in_at is null;
    if not found then return '{"state":"used","ticket":true}'; end if;
    insert into jetuna_private.team_log(event_id,actor,action) values(event_arg,actor,'ticket_admit');
    return jsonb_build_object('state','accepted','ticket',true,'label','№ '||ticket.order_number);
  end if;
  if guest.admitted_at is not null then
    return jsonb_build_object('state','used','label',guest.label);
  end if;
  if action_arg='issue' then
    update public.event_outreach_drafts set invite_token=coalesce(invite_token,gen_random_uuid())
      where id=guest.id returning * into guest;
    return jsonb_build_object('state','issued','token',guest.invite_token,'label',guest.label);
  end if;
  if day_of_event<>(now() at time zone 'Europe/Moscow')::date then return '{"state":"early"}'; end if;
  if action_arg='inspect' then return jsonb_build_object('state','valid','label',guest.label); end if;
  update public.event_outreach_drafts set admitted_at=clock_timestamp() where id=guest.id;
  insert into jetuna_private.team_log(event_id,actor,action,subject) values(event_arg,actor,'admit',guest.id);
  return jsonb_build_object('state','accepted','label',guest.label);
end $function$
;
CREATE OR REPLACE FUNCTION jetuna_private.team_workspace(op text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 me uuid:=auth.uid();
 ev uuid:=(args->>'event')::uuid;
 target uuid:=(args->>'member')::uuid;
 requested text:=args->>'duty';
 owner_id_arg uuid;
 my_duty text;
 result jsonb;
begin
 if me is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then raise insufficient_privilege; end if;
 if op='events' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'title',e.title,'day',e.event_date,
   'duty',case when e.organizer_id=me then 'owner' else m.duty end) order by e.event_date desc),'[]')
   from public.events e left join jetuna_private.event_team m
   on m.event_id=e.id and m.member_id=me and m.owner_id=e.organizer_id
   where e.organizer_id=me or (m.member_id=me and e.status='active'));
 end if;
 select organizer_id into owner_id_arg from public.events where id=ev and (organizer_id=me or status='active') for share;
 if not found then raise insufficient_privilege; end if;
 if owner_id_arg=me then my_duty:='owner';
 else
  select duty into my_duty from jetuna_private.event_team where event_id=ev and member_id=me and owner_id=owner_id_arg for share;
  if not found then raise insufficient_privilege; end if;
 end if;
 if op in ('assign','remove') then
  if my_duty<>'owner' or target is null or target=me then raise insufficient_privilege; end if;
  if op='assign' then
   insert into jetuna_private.event_team(event_id,member_id,owner_id,duty) values(ev,target,me,requested)
    on conflict(event_id,member_id) do update set duty=excluded.duty,owner_id=excluded.owner_id;
  else
   delete from jetuna_private.event_team where event_id=ev and member_id=target and owner_id=me;
   if not found then raise invalid_parameter_value; end if;
  end if;
  insert into jetuna_private.team_log(event_id,actor,action,subject) values(ev,me,case when op='remove' then op else requested end,target);
  return 'true';
 end if;
 if op is distinct from 'summary' then raise invalid_parameter_value; end if;
 result:=jsonb_build_object('duty',my_duty);
 if my_duty in ('owner','admin','manager') then
  result:=result||(select jsonb_build_object('guests',count(*),'admitted',count(admitted_at))
    from public.event_outreach_drafts where event_id=ev and owner_id=owner_id_arg and kind='guest');
  result:=result||(select jsonb_build_object('tickets',count(*),'entered',count(o.checked_in_at))
    from public.orders o where o.event_id=ev and o.status='paid' and o.payment_provider='manual_sbp'
      and exists(select from jetuna_private.concert_transfer c where c.stage='paid' and c.buyer=o.user_id
         and (c.issued=o.id or o.id=any(c.issued_ids))));
 end if;
 if my_duty='owner' then
  result:=result||jsonb_build_object('members',(select coalesce(jsonb_agg(jsonb_build_object(
   'id',m.member_id,'name',p.full_name,'duty',m.duty)),'[]')
   from jetuna_private.event_team m join public.profiles p on p.id=m.member_id where m.event_id=ev and m.owner_id=me));
 end if;
 if my_duty in ('owner','admin') then
  result:=result||jsonb_build_object('log',(select coalesce(jsonb_agg(to_jsonb(l) order by at_time desc),'[]')
   from (select at_time,action,actor,subject from jetuna_private.team_log where event_id=ev order by at_time desc limit 50) l));
 end if;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.audience_feedback(action text, target uuid DEFAULT NULL::uuid, rating integer DEFAULT NULL::integer, message text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;