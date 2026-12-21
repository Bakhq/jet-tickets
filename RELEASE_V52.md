# Jetūna V5.2 — афиша и бесплатная регистрация

## Deployment
- Supabase additive migration `20261221040349_free_event_registration_v52.sql` already applied to the connected Jetūna project. Do not apply twice.
- The migration adds an opt-in boolean (default false) to events and independent event_registrations. No existing records are removed or converted. Existing orders/ticket_tiers/order_items remain.
- Both restrictive checkout INSERT policies and revoked payment RPC permissions must stay in place. Do not merge the earlier paid-checkout PR alongside this release.
- Deploy only by merging this PR into main after review. The previous GitHub Pages deployment remains active until then.
- After deployment, sign in as an organizer and explicitly enable registration for an actually free event. No existing event was enabled automatically. Verify the event shows under /catalog?free=1.
- RSVP means a statement of intent, not a reserved seat, a QR ticket or payment; no capacity or email notifications. Organizer can see counts and technical participant IDs/timestamps through RLS. Participant can cancel their own registration. Do not collect contact/payment details in RSVP.
- Rollback: revert frontend commit; new additive schema can remain dormant. Never drop registration records as rollback.

## Verification
- Build: `npm run build` (local without production environment variables; production prerender not tested).
- Browser scenarios: run Vite with VITE_SUPABASE_URL=https://jetuna-test.invalid and VITE_SUPABASE_ANON_KEY=jetuna-test-only; run `node test-design-integration.mjs` and `node test-free-registration.mjs` with TEST_SITE_URL and optional CHROMIUM_EXECUTABLE. Requests mocked and external network blocked.
- Database: `supabase/tests/free_registration_rollback.sql` verifies permissions, owner access, duplicates, closed/past/draft events, anonymous auth, outsider isolation, organizer counts and cancellation. Requires three existing auth users; fixtures rolled back, no user data printed.
- After migration: 11 events, 11 orders, 12 order items, 23 tiers, 0 RSVP, 0 opt-ins, 2 restrictive checkout blocks. Baseline counts unchanged.
- Existing Supabase warnings remain for handle_new_user EXECUTE grants and leaked-password protection. Review separately before re-opening sales.
