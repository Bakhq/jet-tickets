-- Read-only release guard: no writes, no real user records.
select
  (select count(*) from public.events) as events,
  (select count(*) from public.orders) as orders,
  (select count(*) from public.order_items) as order_items,
  (select count(*) from public.ticket_tiers) as tiers,
  (select moderation_enabled from public.jetuna_release_flags where id) as moderation_enabled,
  (select count(*) from pg_policies where schemaname='public' and
    policyname in ('checkout_maintenance_block','checkout_items_maintenance_block')
    and permissive='RESTRICTIVE' and cmd='INSERT' and with_check='false') as checkout_blocks,
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity) as public_tables_without_rls;
-- Expected: moderation_enabled=true, checkout_blocks=2, public_tables_without_rls=0.
