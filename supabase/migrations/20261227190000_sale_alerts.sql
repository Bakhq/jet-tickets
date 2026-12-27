begin;
create table jetuna_private.sale_alerts(
 user_id uuid not null references auth.users(id) on delete cascade,
 event_id uuid not null references public.events(id) on delete cascade,
 primary key(user_id,event_id)
);
create index sale_alert_event on jetuna_private.sale_alerts(event_id);
-- Future checkout must explicitly signal availability and clear it on closure.
-- No client grants or scheduled activation based on tier dates alone.
create table jetuna_private.sale_openings(
 event_id uuid primary key references public.events(id) on delete cascade,
 opened_at timestamptz not null default now()
);
alter table jetuna_private.sale_alerts enable row level security;
alter table jetuna_private.sale_openings enable row level security;
revoke all on jetuna_private.sale_alerts,jetuna_private.sale_openings from public,anon,authenticated;

create function jetuna_private.my_sale_alerts() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',a.event_id,'title',e.title,'slug',e.slug,'day',e.event_date,
   'state',case when e.id is null or e.free_registration_enabled
     or e.event_date<(now() at time zone 'Europe/Moscow')::date then 'closed'
     when o.opened_at<=now() and exists(
       select from public.ticket_tiers t where t.event_id=e.id and not t.archived and t.price>0
         and t.capacity>t.sold and (t.starts_at is null or t.starts_at<=now())
         and (t.ends_at is null or t.ends_at>now())
     ) then 'open' else 'waiting' end
 ) order by e.event_date,a.event_id),'[]'::jsonb)
 from jetuna_private.sale_alerts a
 left join public.events e on e.id=a.event_id and e.status='active'
 left join jetuna_private.sale_openings o on o.event_id=a.event_id
 where a.user_id=auth.uid() and (auth.jwt()->>'is_anonymous')='false'
$$;
create function jetuna_private.set_sale_alert(event_arg uuid,enabled_arg boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' or enabled_arg is null
 then raise insufficient_privilege; end if;
 if enabled_arg then
   perform 1 from public.events e where e.id=event_arg and e.status='active'
     and e.organizer_id is distinct from actor and not e.free_registration_enabled
     and e.event_date>=(now() at time zone 'Europe/Moscow')::date
     and exists(select from public.ticket_tiers t where t.event_id=e.id and not t.archived and t.price>0)
     for share;
   if not found then raise invalid_parameter_value; end if;
   insert into jetuna_private.sale_alerts values(actor,event_arg) on conflict do nothing;
 else
   delete from jetuna_private.sale_alerts where user_id=actor and event_id=event_arg;
 end if;
 return enabled_arg;
end $$;
create function public.my_sale_alerts() returns jsonb language sql stable security invoker set search_path='' as $$
 select jetuna_private.my_sale_alerts()
$$;
create function public.set_sale_alert(event_arg uuid,enabled_arg boolean) returns boolean language sql security invoker set search_path='' as $$
 select jetuna_private.set_sale_alert(event_arg,enabled_arg)
$$;
revoke all on function public.my_sale_alerts(),public.set_sale_alert(uuid,boolean),
 jetuna_private.my_sale_alerts(),jetuna_private.set_sale_alert(uuid,boolean) from public,anon;
grant execute on function public.my_sale_alerts(),public.set_sale_alert(uuid,boolean),
 jetuna_private.my_sale_alerts(),jetuna_private.set_sale_alert(uuid,boolean) to authenticated;
commit;
