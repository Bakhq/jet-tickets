# V6.1 Security Shield — review candidate

Built on the existing V6.1 Excellence branch; no production deployment or database migration authorized by this change.

- Generate historical ticket QR codes locally with a pinned MIT-licensed implementation and synthetic UUID regression tests.
- Restrict ticket artifacts to paid orders; preserve historical records.
- Separate account-scoped React state and roles when the authenticated identity changes.
- Add conservative document-level CSP and no-referrer policy; these are not replacements for server-side headers.
- Restrict Pages build/deploy to main. Deployment validates public Supabase configuration before bundling; CI uses synthetic values only.
- PR CI checks lint/build, local QR roundtrip, configuration, browser regressions and npm production advisory status.
- A rollback-only SQL review script proposes reduced grants during maintenance; no production SQL is applied.
- Before a commercial launch: independently verify live headers, full dependency/history scanning, privileged role test matrix and database grants in staging. Replace or integrity-pin the legacy on-demand PDF dependency and verify PDF with Cyrillic fonts. Keep checkout disabled and moderation enforced until separate explicit approval.
