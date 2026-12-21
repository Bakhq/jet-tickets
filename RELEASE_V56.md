# Jetūna V5.6 — Audience
## Features
- Artist subscriptions (private per account), existing organizer subscriptions retained.
- Account sections: subscriptions, notifications, recommendations. Bell opens notifications.
- Notification feed is calculated from upcoming, currently published events linked to followed published artists or organizers. All upcoming matches initially appear unread, even if published before the subscription. Marking a specific moderation revision read is persistent; a new approved revision is unread again. Removing a follow hides its events unless there is another matching follow. No email, push, SMS, background delivery or marketing consent assumed.
- Recommendations use explicit follows and categories of favorite published events, not page views; matching public future events only, excluding favorites. No new tracking.
- Explicit Telegram/WhatsApp/VK share menu plus copy and native share if available. Official canonical URL (no session/query parameters). Drafts cannot be shared through the control.
- Catalogue prerender, PNG fallback preview, runtime page titles/canonical/metas and noindex on private/unknown routes. Existing scheduled Pages refresh remains; build-time snapshots can lag moderation by a deploy cycle. Search ranking/indexing and messaging-app preview caching are external.
- Existing premium visual system, moderator and payment barriers retained.
## Release procedure (requires owner approval)
1. Apply `supabase/migrations/20261221060000_audience_v56.sql` via Supabase migration tool to production project vtbajbyhozdvbkezwsgu, verifying the two tables, grants and RLS. Additive only; no previous rows modified. This migration HAS NOT been applied permanently as part of this PR.
2. Run `supabase/tests/audience_rollback.sql` after applying (fixture changes are rolled back). Verify moderation flag true, checkout restrictive policies and existing event.
3. Merge only after approval and successful database migration. Verify GitHub Pages build/deploy and browse public site; test real user subscriptions/notifications with owner-approved test account. Do not enable payments.
4. If Pages fails, leave existing tables intact; V5.5 ignores them. Do not delete user data.
## Validation
- Production Vite build with mock environment; mock SEO REST fixture passed. The deliberately invalid mock Supabase URL cannot generate real event snapshots, but fixture test verifies them.
- Browser tests with mock API: audience flow (artist follow/unfollow, notification read/revision, recommendation, sharing, canonical/noindex, closed checkout, mobile), platform moderation, community, culture, free registration, design.
- Real database: migration and RLS tests executed in an outer transaction and rolled back. Verified both new tables absent afterward, moderation true, 12 events and 11 orders preserved, payment barriers present.
- No production migration/deploy, external email/push, physical device, real signed-in production or messaging-app send tests in this PR.
