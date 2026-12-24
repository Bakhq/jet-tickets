# Jetūna — optional server-side headers and health checks

This change does **not** deploy anything, enable payments, change moderation, alter Supabase, or modify DNS. GitHub Pages remains the live host. The optional Caddy configuration serves the existing validated static build and adds real response headers; it is not used by Pages.

## V6.1 release record (2026-12-22)

The three separately approved migrations have been applied and read-only access checks passed. The Supabase migration tool assigned production timestamps independently of repository filenames:

| Production migration | Repository migration |
| --- | --- |
| 20261222042025_security_shield_financial_privileges | 20261222000238_security_shield_financial_privileges.sql |
| 20261222042131_security_shield_storage_profile_privileges | 20261222040806_security_shield_storage_profile_privileges.sql |
| 20261222051119_security_shield_admin_mfa | 20261222000242_security_shield_admin_mfa.sql |

Do not reapply these migrations or blindly run a full migration push against production; reconcile migration history before any future CLI-based rollout. AAL1 cannot read admin statistics or platform analytics; AAL2 permits them for an authorized administrator. The checks were transaction-scoped and did not update existing rows.

## Before moving the site

- Select a supported VPS/static HTTPS host reachable for the core Russian audience. Test actual access from the target region before committing. Do not introduce a CDN/proxy dependency without checking local connectivity.
- Use a current patched Caddy release, scan the chosen production package/image, keep TLS and renewals monitored, and restrict administration. The pinned container in CI is for disposable tests only.
- Serve only validated `dist/` as read-only content. Never copy source files, environment files, private keys or database credentials. Retain the existing public Supabase configuration and scheduled public event-metadata rebuilds.
- On a separate test hostname, verify HTTPS, public routes, direct URLs, OAuth/reset redirects, event previews, organizer/moderator flows, and checkout maintenance. Configure the approved production hostname and certificate only after owner consent. Keep a rollback plan with the original Pages DNS records and deployment.
- No domain switch or paid service is authorized by this PR. Keep sales disabled and mandatory moderation in force.

## Controls

- Real HTTP Content-Security-Policy with `frame-ancestors 'none'` and no remote script sources; X-Frame-Options DENY; nosniff; no-referrer; limited device/payment permissions; popup-compatible opener policy. The frontend meta CSP remains defense in depth.
- HSTS begins at 300 seconds on HTTPS only; after verified certificate renewal and rollback planning, consider raising max-age. No preload or includeSubDomains in this initial configuration.
- HTML is not HTTP-cached; fingerprinted Vite assets may be cached immutably. Sensitive routes are noindex. Known SPA routes preserve direct navigation; absent assets return HTTP 404. The public frontend is not an authorization boundary: database RLS and AAL2 still enforce privileged access.
- The CI job tests the actual header configuration using an isolated local TLS server and its test CA, with no production secrets. A read-only daily check (only active once this workflow is merged into the default branch) verifies public HTTPS and static release health. It reports existing live header gaps as diagnostics, not false successes. The monitor is not a full functional browser test, Russia-region probe, or uptime SLA.

## References

- https://caddyserver.com/docs/caddyfile/patterns
- https://caddyserver.com/docs/caddyfile/directives/header
- https://caddyserver.com/docs/automatic-https
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
