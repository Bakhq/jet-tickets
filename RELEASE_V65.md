# Jetūna V6.5 — Mobile Premium

## Scope
- Mobile dock for home, catalog, calendar, favorites and account; active section, compact top bar, touch targets, responsive overflow and Escape/outside dismissal.
- Existing menu includes artist and community pages, organizers, install link and authenticated admin entry. Admin workspace keeps the dock out of editing screens.
- Responsive mobile forms, account/organizer section navigation, tariff editor, safe-area insets and reduced-motion behavior. Existing vector Jetūna logo retained.
- Mobile hero derived from existing brand photography: 27,316 bytes rather than 78,742 bytes (65.3% smaller image transfer at phone widths). Desktop source remains untouched.
- Install UI responds to browser install availability, dismissal and completion. Offline service worker policy unchanged: only static offline screen and icon, no private or API cache.

## Safe validation
No SQL/data changes, payment activation, authorization logic changes, secrets or production configuration changes. Existing mandatory moderation, AAL2, paid checkout maintenance and tariffs are preserved.
Local lint, production build with synthetic test configuration, dist allowlist, SEO and security assertions. Chromium is not installed in the local executor, so run browser verification in the isolated pull-request GitHub CI before merge.
CI includes 320/390/430px dock and route tests, desktop layout, mobile account/organizer forms, existing regression tests, MFA/tariff flow at 320px, PWA prompt state/offline behavior, and existing disposable database tests. Real iOS Safari installation and hardware keyboard behavior still require device verification.
Do not publish without owner approval.
