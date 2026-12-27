begin;
create table jetuna_private.channel_views (
 event_id uuid not null references public.events(id) on delete cascade,
 day date not null,
 source text not null check(source in ('telegram','whatsapp','instagram','vk')),
 views bigint not null default 1 check(views>0),
 primary key(event_id,day,source)
);
alter table jetuna_private.channel_views enable row level security;
revoke all on jetuna_private.channel_views from public,anon,authenticated;

create function jetuna_private.record_channel_view(p_event_id uuid,p_source text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_source is null or p_source not in ('telegram','whatsapp','instagram','vk') then raise invalid_parameter_value; end if;
 perform 1 from public.events where id=p_event_id and status='active' for share;
 if not found then return; end if;
 perform jetuna_private.record_event_view(p_event_id);
 insert into jetuna_private.channel_views as counts(event_id,day,source)
 values(p_event_id,(now() at time zone 'Europe/Moscow')::date,p_source)
 on conflict(event_id,day,source) do update set views=counts.views+1;
end $$;

create function public.record_channel_view(p_event_id uuid,p_source text)
returns void language sql security invoker set search_path='' as $$
 select jetuna_private.record_channel_view(p_event_id,p_source)
$$;
revoke all on function public.record_channel_view(uuid,text),jetuna_private.record_channel_view(uuid,text) from public;
grant execute on function public.record_channel_view(uuid,text),jetuna_private.record_channel_view(uuid,text) to anon,authenticated;

-- Reuse the existing owner and administrator scope, including the AAL2 check.
create function jetuna_private.channel_analytics(p_days integer,p_admin boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 snapshot jsonb:=jetuna_private.workspace_analytics(p_days,p_admin);
 totals jsonb;
begin
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into totals from (
  select c.event_id,c.source,sum(c.views) as views
  from jsonb_to_recordset(snapshot->'events') as e(id uuid)
  join jetuna_private.channel_views c on c.event_id=e.id
  where c.day between (snapshot->>'start')::date and (snapshot->>'end')::date
  group by c.event_id,c.source
 ) x;
 return snapshot || jsonb_build_object('channels',totals);
end $$;
revoke all on function jetuna_private.channel_analytics(integer,boolean) from public,anon;
grant execute on function jetuna_private.channel_analytics(integer,boolean) to authenticated;
create or replace function public.workspace_analytics(p_days integer,p_admin boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jetuna_private.channel_analytics(p_days,p_admin)
$$;
commit;
