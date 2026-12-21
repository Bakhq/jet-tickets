# Jetūna V6.1 Excellence — draft, 2026-12-21

## Verified baseline
- main: 323ac9bdc065038a240df3fed58efa6b2e24510c; V6.0 release.
- Live Supabase read-only checks: events 12, orders 11, order_items 12, ticket_tiers 24; moderation true; 2 restrictive checkout INSERT policies with false checks. All 15 public tables have RLS.
- Security advisor: leaked password protection disabled (1 warning); 4 private tables with RLS and no policies (informational, keep private).
- Performance advisor: 7 foreign keys without covering indexes, 40 RLS initplan warnings, 16 multiple permissive policy warnings, 5 unused index notices. These are scale recommendations, not measured production latency.
- Public domain could not be opened from the audit environment (DNS/web fetch unavailable). No live browser, Lighthouse or field Core Web Vitals measurements. Do not infer an outage. Prior V6.0 browser tests are not new evidence.

## Changes in this branch
- Remove redundant Google Fonts CSS (Jost Variable already bundled), global CDN jsQR and jsPDF requests. Scanner uses installed jsqr; PDF loads the existing pinned CDN version only on explicit download with timeout/retry. Remaining risk: jsPDF 2.5.1 and remote PDF fonts need a reviewed package/lockfile upgrade and actual PDF test before commercial launch. No new dependency.
- Lazy/async below-fold category photos; retain high-priority hero and original visual identity.
- Generate static metadata HTML for all seven sitemap information routes, normalize trailing slash and deduplicate sitemap, self-canonical auth pages and noindex for auth/private routes and 404.
- npm ci for reproducible deploy; independent PR-only CI (no deploy, fake API, no production secrets) with lint, build, static SEO checks, existing browser regression at 1440/390/320 and brand/checkout tests. Results must be reviewed; not yet verified at commit time.
- Read-only database release guard.

## Database follow-up (not applied)
Do not change live schema, roles, moderation, checkout, Telegram flags or records in this PR. Seven index candidates verified against foreign key column metadata: events(organizer_id), order_items(order_id), order_items(tier_id), orders(checked_in_by), orders(event_id), orders(user_id), ticket_tiers(event_id). Stage a migration and EXPLAIN/rollback verification separately. Do not drop unused indexes or combine RLS policies solely to clear lint; verify role behavior and query plans first. Review leaked password protection availability and enable with explicit approval; [Supabase password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). [RLS performance](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan).

## Release gates
- CI must pass; test live site with browser, mobile and Lighthouse; authenticated buyer/organizer/admin workflows and PDF download; check no unexpected requests or horizontal overflow, real SEO status and social previews. Measure performance, not estimates.
- Keep checkout and scanner maintenance gates; no real orders, payments, notifications, or database writes during audit.
- Do not merge or publish until owner explicitly approves after checks. No auto-merge.
