-- Disposable fixture after demo_wallet_setup.sql only.
alter table events add primary key(id);
alter table events add column free_registration_enabled boolean default false;
alter table ticket_tiers add column per_buyer int, add column starts_at timestamptz, add column ends_at timestamptz;
