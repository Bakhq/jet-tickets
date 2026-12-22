# Administrator ticket pricing — maintenance mode

The administrator can select a future active event or an event awaiting review in /admin, assign its first price, or change the price of an existing unsold, unreferenced tier. The price is in whole RUB (1–1,000,000). Existing multi-tier names, IDs, capacities, sales counts, order items and orders are preserved. A new default tier has zero capacity and no sold tickets. Free-registration events, past events, and tiers with an order reference or nonzero sold count cannot be priced through this operation.

The public event card and details already use ticket_tiers; an approved event's new price is visible on the next data fetch. A pending event stays private until moderation. Every real price change increments the moderation revision; a stale moderator decision or price edit must reload. No status is changed by the operation. Direct financial table writes remain revoked, including for administrators; the private definer function provides only a narrowly scoped, AAL2-checked action through an invoker wrapper. It also checks the maintenance and moderation invariants before acting.

## Release sequence

1. Pass the new disposable PostgreSQL tests and mocked browser tests in GitHub Actions.
2. With separate owner approval apply the exact staged SQL in `supabase/pending/admin_ticket_price.sql` using Supabase migration tooling. It changes no event price or existing data on application. No Supabase CLI is available in the local working environment, so the script is staged outside the auto-applied migration directory; record the actual provider-assigned migration ID at approved rollout. Do not blindly push historical migrations.
3. Verify RLS, function privileges, maintenance checks and denied AAL1 access read-only. Merge and deploy the interface only after owner approval. Do not enable checkout or change any price by migration. The administrator chooses and saves prices personally.
4. Verify the event detail and administrator workflow after deployment. No real orders or paid checkout testing during maintenance.
