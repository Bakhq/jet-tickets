-- Private shadow ledger only. No checkout permissions or real inventory changes.
begin;
create table jetuna_private.hub_config (
 event_id uuid primary key references public.events(id) on delete cascade,
 owner_id uuid not null references public.profiles(id),
 provider text not null check(provider in ('off','sandbox','nethouse','external','yookassa')),
 remote_id text, link text, version uuid not null default gen_random_uuid(),
 checked_at timestamptz,
 check ((provider='nethouse')=(remote_id is not null)),
 check (remote_id is null or remote_id ~ '^[1-9][0-9]{0,14}$'),
 check (link is null or (length(link)<=1000 and link ~ '^https://[a-z0-9.-]+/[^[:space:]\\]*$')),
 unique(owner_id,remote_id)
);
create table jetuna_private.hub_log (
 seq bigint generated always as identity primary key,
 event_id uuid not null references public.events(id) on delete cascade,
 owner_id uuid not null, version uuid not null, provider text not null,
 ref text not null, kind text not null, rub bigint not null, qty integer not null,
 tickets jsonb not null, recorded_at timestamptz not null default clock_timestamp()
);
create unique index hub_refund_once on jetuna_private.hub_log(version,ref,(tickets->>0)) where kind='refund_note';
create index hub_history on jetuna_private.hub_log(event_id,owner_id,seq desc);
create index hub_last on jetuna_private.hub_log(version,ref,seq desc);
alter table jetuna_private.hub_config enable row level security;
alter table jetuna_private.hub_log enable row level security;
revoke all on jetuna_private.hub_config, jetuna_private.hub_log from public,anon,authenticated;

create function jetuna_private.hub_action(ev uuid, cmd text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 owner uuid; admin_ok boolean; cfg jetuna_private.hub_config;
 item jsonb; last_row jetuna_private.hub_log; history jsonb;
 source text; address text; remote text; entry text; qty int; amount bigint; codes jsonb;
 worker boolean := cmd in ('sync','binding') and coalesce(auth.jwt()->>'role','')='service_role';
begin
 if cmd is null or args is null or jsonb_typeof(args)<>'object' then raise exception 'Invalid request'; end if;
 if not worker and (auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)) then raise exception 'Denied'; end if;
 admin_ok:=coalesce(auth.jwt()->>'aal','')='aal2' and exists(
   select 1 from public.profiles where id=auth.uid() and is_admin);
 select organizer_id into owner from public.events where id=ev
   and (worker or admin_ok or (organizer_id=auth.uid() and cmd='view')) for update;
 if owner is null or not (worker or admin_ok or (auth.uid()=owner and cmd='view')) then raise exception 'Denied'; end if;
 select * into cfg from jetuna_private.hub_config where event_id=ev and owner_id=owner;
 if worker and cmd='binding' then
   if cfg.provider is distinct from 'nethouse' or owner::text is distinct from args->>'owner_id' or cfg.remote_id is distinct from args->>'remote_id' then raise exception 'Wrong mapping';end if;
   return jsonb_build_object('version',cfg.version,'checked_at',cfg.checked_at);
 end if;
 if cmd<>'view' and cfg.version::text is distinct from args->>'version' then raise exception 'Stale configuration';end if;
 if cmd='save' then
   if not admin_ok then raise exception 'Denied';end if;
   source:=args->>'provider';
   if source='nethouse' then remote:=args->>'remote_id'; end if;
   if source in ('external','nethouse') then address:=nullif(args->>'link','');end if;
   if address ~ '[?#]' then raise exception 'No URL parameters';end if;
   if source='external' and address is null then raise exception 'Missing URL';end if;
   if source='nethouse' and address is not null and address !~ '^https://([a-z0-9-]+[.])*nethouse[.]ru/' then raise exception 'Invalid URL';end if;
   if cfg.version is not null and (source,remote,address) is not distinct from (cfg.provider,cfg.remote_id,cfg.link) then
     return jetuna_private.hub_action(ev,'view','{}'::jsonb);
   end if;
   insert into jetuna_private.hub_config(event_id,owner_id,provider,remote_id,link)
    values(ev,owner,source,remote,address)
    on conflict(event_id) do update set owner_id=excluded.owner_id,provider=excluded.provider,
    version=gen_random_uuid(),remote_id=excluded.remote_id,link=excluded.link,checked_at=null
    returning * into cfg;
   insert into jetuna_private.hub_log(event_id,owner_id,version,provider,ref,kind,rub,qty,tickets)
    values(ev,owner,cfg.version,cfg.provider,'settings','configured',0,0,'[]');
 elsif cmd in ('reserve','pay','fail','refund') then
   if not admin_ok or cfg.provider is distinct from 'sandbox' then raise exception 'Sandbox only';end if;
   if cmd='reserve' then
     qty:=(args->>'qty')::int;
     if qty is null or qty not between 1 and 40 or qty + coalesce((select sum(s.qty) from
       (select distinct on (ref) l.qty,kind,recorded_at from jetuna_private.hub_log l where version=cfg.version order by ref,seq desc) s
       where s.kind='paid' or (s.kind='pending' and s.recorded_at>now()-interval '10 minutes')),0)>40
       then raise exception 'No seats';end if;
     entry:=gen_random_uuid()::text;
     codes:='[]'; source:='pending';
   else
     select * into last_row from jetuna_private.hub_log where version=cfg.version and ref=args->>'ref' order by seq desc limit 1;
     if last_row.seq is null or last_row.seq::text is distinct from args->>'seq' or
        (cmd='refund' and last_row.kind<>'paid') or (cmd<>'refund' and last_row.kind<>'pending')
        then raise exception 'Invalid transition';end if;
     qty:=last_row.qty;entry:=last_row.ref;
     source:=case when cmd='refund' then 'refunded' when last_row.recorded_at<=now()-interval '10 minutes' then 'expired'
       when cmd='pay' then 'paid' else 'failed' end;
     if source='paid' then
       select jsonb_agg(jsonb_build_object('id','TEST-'||gen_random_uuid()::text,'state','valid')) into codes from generate_series(1,qty);
     elsif source='refunded' then
       select jsonb_agg(x||'{"state":"cancelled"}'::jsonb) into codes from jsonb_array_elements(last_row.tickets) x;
     else codes:='[]';end if;
   end if;
   insert into jetuna_private.hub_log(event_id,owner_id,version,provider,ref,kind,rub,qty,tickets)
    values(ev,owner,cfg.version,cfg.provider,entry,source,qty*2000,qty,codes);
 elsif cmd='sync' then
   if to_jsonb(cfg.checked_at) is distinct from nullif(args->'checked_at','null'::jsonb) then raise exception 'Concurrent sync';end if;
   if not worker or cfg.provider is distinct from 'nethouse' or cfg.remote_id is distinct from args->>'remote_id'
      or owner::text is distinct from args->>'owner_id' or jsonb_typeof(args->'rows') is distinct from 'array'
      or jsonb_array_length(args->'rows')>500 then raise exception 'Invalid binding'; end if;
   for item in select value from jsonb_array_elements(args->'rows') loop
     entry:=item->>'ref'; qty:=(item->>'qty')::int; amount:=(item->>'rub')::bigint; codes:=item->'tickets';
     if entry !~ '^[1-9][0-9]{0,15}$' or qty<0 or amount<0 or jsonb_typeof(codes)<>'array'
        or item->>'kind' not in ('pending','paid','cancelled','partial','review','free')
        or exists(select 1 from jsonb_array_elements(codes) x where x->>'state' not in ('pending','valid','cancelled','used','expired','review')
          or x->>'id' !~ '^[1-9][0-9]{0,15}$') then raise exception 'Bad record';end if;
     select * into last_row from jetuna_private.hub_log where version=cfg.version and ref=entry order by seq desc limit 1;
     if (last_row.kind,last_row.qty,last_row.rub,last_row.tickets) is distinct from (item->>'kind',qty,amount,codes) then
       insert into jetuna_private.hub_log(event_id,owner_id,version,provider,ref,kind,rub,qty,tickets)
        values(ev,owner,cfg.version,cfg.provider,entry,item->>'kind',amount,qty,codes);
     end if;
   end loop;
   update jetuna_private.hub_config set checked_at=clock_timestamp() where event_id=ev;
   return jsonb_build_object('ok',true);
 
 elsif cmd='note_refund' then
   if not admin_ok or cfg.provider is distinct from 'nethouse' then raise exception 'Denied';end if;
   select * into last_row from jetuna_private.hub_log where version=cfg.version and ref=args->>'ref' order by seq desc limit 1;
   if last_row.kind not in ('partial','cancelled') or last_row.seq is null or last_row.seq::text is distinct from args->>'seq'
     then raise exception 'No cancellation';end if;
   amount:=(args->>'rub')::bigint;
   if amount<=0 or amount>last_row.rub or amount+coalesce((select sum(rub) from jetuna_private.hub_log where version=cfg.version and ref='refund-'||last_row.ref),0)>last_row.rub then raise exception 'Bad amount';end if;
   insert into jetuna_private.hub_log(event_id,owner_id,version,provider,ref,kind,rub,qty,tickets)
    values(ev,owner,cfg.version,cfg.provider,'refund-'||last_row.ref,'refund_note',amount,0,jsonb_build_array(last_row.seq));
 elsif cmd<>'view' then raise exception 'Unknown command';end if;
 select coalesce(jsonb_agg(to_jsonb(h) order by seq desc),'[]') into history from (
   select seq,ref,kind,provider,l.qty,rub,recorded_at,tickets,version from jetuna_private.hub_log l
   where event_id=ev and owner_id=owner order by seq desc limit 100) h;
 return jsonb_build_object('config',jsonb_build_object('provider',coalesce(cfg.provider,'off'),
  'version',cfg.version,'remote_id',cfg.remote_id,'link',case when admin_ok then cfg.link end,
  'checked_at',cfg.checked_at),'history',history);
end $$;
create function public.payment_hub(ev uuid,cmd text,args jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
 select jetuna_private.hub_action(ev,cmd,args)
$$;
revoke execute on function jetuna_private.hub_action(uuid,text,jsonb),public.payment_hub(uuid,text,jsonb) from public,anon;
grant usage on schema jetuna_private to authenticated, service_role;
grant execute on function jetuna_private.hub_action(uuid,text,jsonb),public.payment_hub(uuid,text,jsonb) to authenticated,service_role;
commit;
