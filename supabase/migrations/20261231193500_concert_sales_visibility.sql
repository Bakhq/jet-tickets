create or replace function public.concert_sales_open() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from jetuna_private.concert_transfer_config where singleton and enabled and phone is not null)
$$;
revoke all on function public.concert_sales_open() from public;
grant execute on function public.concert_sales_open() to anon,authenticated;