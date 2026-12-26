-- Disposable fixture following demo_cart_setup.sql only.
alter table events add column moderation_revision bigint default 0;
alter table ticket_tiers add column sold int default 0, add column capacity int default 40;
create table order_items(tier_id uuid);
create or replace function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
