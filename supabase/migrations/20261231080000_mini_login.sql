alter table jetuna_private.tg_links add column mini_allowed boolean not null default false;
create function public.mini_consent(enabled boolean default null) returns boolean language plpgsql security definer set search_path='' as $$
declare flag boolean;
begin
 if auth.uid() is null then return null;end if;
 if enabled is true and (exists(select from public.profiles where id=auth.uid() and is_admin) or exists(select from auth.mfa_factors where user_id=auth.uid() and status='verified')) then return null;end if;
 if enabled is not null then update jetuna_private.tg_links set mini_allowed=enabled where uid=auth.uid();end if;
 select mini_allowed into flag from jetuna_private.tg_links where uid=auth.uid();
 return flag;
end $$;
revoke all on function public.mini_consent(boolean) from public,anon;
grant execute on function public.mini_consent(boolean) to authenticated;
create table jetuna_private.mini_uses(signature text primary key, used_at timestamptz not null default now());
alter table jetuna_private.mini_uses enable row level security;
revoke all on jetuna_private.mini_uses from public,anon,authenticated;
create function public.mini_claim(cid bigint, account uuid, signature_hash text) returns text language plpgsql security definer set search_path='' as $$
declare address text;
begin
 if cid is null or cid<=0 or signature_hash is null or signature_hash !~ '^[0-9a-f]{64}$' then return null;end if;
 select u.email into address from jetuna_private.tg_links l join auth.users u on u.id=l.uid join public.profiles p on p.id=u.id
 where l.mini_allowed and l.chat=cid and l.uid=account and p.is_admin is not true and u.email_confirmed_at is not null and u.deleted_at is null and not u.is_anonymous and (u.banned_until is null or u.banned_until<now())
 and not exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified') for share of l;
 if address is null then return null;end if;
 delete from jetuna_private.mini_uses where used_at<now()-interval '10 minutes';
 insert into jetuna_private.mini_uses(signature) values(signature_hash) on conflict do nothing;
 if not found then return null;end if;
 return address;
end $$;
revoke all on function public.mini_claim(bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.mini_claim(bigint,uuid,text) to service_role;