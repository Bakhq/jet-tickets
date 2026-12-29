-- No new grants or policies. The owner-operated demo function retains access.
set local lock_timeout = '2s';
alter table if exists jetuna_private.yk_demo_stock enable row level security;
