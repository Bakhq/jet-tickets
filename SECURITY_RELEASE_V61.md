# V6.1 Security Shield — review candidate

Built on the existing V6.1 Excellence branch; no production deployment or database migration authorized by this change.

- Generate historical ticket QR codes locally with a pinned MIT-licensed implementation and synthetic UUID regression tests.
- Restrict ticket artifacts to paid orders; preserve historical records.
- Separate account-scoped React state and roles when the authenticated identity changes.
- Add document-level CSP and no-referrer policy; these are not replacements for server-side headers.
- Restrict Pages build/deploy to main. Deployment validates public Supabase configuration before bundling; CI uses synthetic values only.
- PR CI checks lint/build, local QR roundtrip, configuration, browser regressions and npm production advisory status.
- A dedicated financial-grants migration revokes unnecessary writes and anonymous financial reads while preserving authenticated history and public tier reads. It is not applied in production.
- Admin TOTP MFA is required in the interface and enforced in a separate database migration; that migration aborts until all administrators have verified enrollment.
- jsPDF is pinned to 4.2.1, dynamically imported from the local bundle; PT Sans TTFs are served locally with their OFL license. No third-party PDF script is loaded.
- Strict document CSP blocks remote executable scripts. Actual HTTP security headers are audited from a read-only CI job; a hosting/proxy change may be required for server-side anti-framing.
- Before a commercial launch: independently verify live headers, full dependency/history scanning, privileged role test matrix and database grants in staging. Verify the locally bundled PDF generation and Cyrillic font regression tests. Keep checkout disabled and moderation enforced until separate explicit approval.

## Safe rollout (explicit approval required)

1. Review and pass CI, including disposable database tests. Merge/deploy the UI only after approval.
2. The administrator opens /admin, personally enrolls TOTP and confirms a six-digit code. Check login and moderation in the verified session.
3. Apply the financial privilege migration and validate read access; keep maintenance policies intact.
4. Check verified TOTP enrollment for every administrator, then explicitly approve the MFA database migration. It fails closed if any admin is unenrolled. Confirm an AAL1 session cannot access review decisions/analytics and AAL2 works. Never share TOTP secrets or recovery codes.
5. Verify live response headers. A meta CSP cannot supply HSTS or frame-ancestors; if the host cannot set these, plan a controlled reverse-proxy migration, not an unreviewed DNS change.

## Continuous security and payment retirement

- The retired direct-transfer QR, legacy unreachable payment/sandbox screens and old V5 ZIP are removed from the proposed tree. Git history is not rewritten, historical orders and paid-ticket QR/PDF remain intact.
- A release artifact allowlist is enforced in PR CI and before Pages upload; it rejects hidden files, archives, source maps, unexpected paths, symlinks and retired payment assets/references.
- PR checks now exercise both checkout paths on desktop and mobile, and audit the complete npm dependency set.
- GitHub Actions use verified immutable commit SHAs; Dependabot proposes weekly npm and Actions updates for review.
- A read-only pinned Gitleaks container scans proposed changes and the current tree on PRs and reachable Git history on scheduled/manual runs. Findings fail CI; no scanner transcripts, credential values or reports are published. History scanning is complementary to GitHub native Secret Protection (enable push protection separately if not already enabled). It cannot guarantee discovery of every credential or inspect deleted refs or inaccessible logs.

## Storage & profile least privilege (third staged migration)

- Confirmed in the production catalog (read-only): 15 public tables have RLS; four private operational tables have RLS enabled without client access or policies, intentionally fail-closed. The organizer summary view uses security_invoker.
- Legacy storage policies allowed any non-anonymous signed-in account to upload to its own folder and authenticated sessions to list all covers. Existing moderation already blocked replacement/deletion. The new migration narrows upload and listing to actual organizers' own folders and makes cover immutability independent of future permissive policies. The existing bucket remains public (JPEG, PNG, WebP; 5 MiB), so known public links work; no media is deleted. This is not a private draft-bucket workflow, and a guessed/shared URL is still public. Bucket MIME restrictions alone are not byte-level malware validation.
- Revoke unused INSERT/DELETE/TRUNCATE/REFERENCES/TRIGGER profile grants and legacy TRUNCATE/REFERENCES/TRIGGER event grants. Keep the existing profile creation Auth trigger, read access and ordinary column-level updates. No event/ticket state changes.
- Apply the third migration only after approval; it has no MFA-enrollment prerequisite, but keep the earlier financial and MFA rollout instructions and check public art, organizer uploads, existing profiles and moderation afterwards. Never run the synthetic fixtures against production.
- Supabase Security Advisor reports no critical finding, one warning for disabled leaked-password protection (available on Pro and above), and four informational private-table/no-policy notices. Do not enable a paid plan without approval. Native GitHub Push Protection still needs owner-side verification; the CI secret scan is complementary.
