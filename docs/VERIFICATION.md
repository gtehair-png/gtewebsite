# Verification record

Local implementation, December 2026 (latest owner infrastructure brief applied):

- Original GTE Hair Comb Logo.png copied unchanged; SHA-256 comparison verifies source and public asset match.
- 16 unit/handler tests: confirmed prices, missing prices/durations, stock not invented, length adjustments, payload validation, client price stripping, valid/invalid Stripe signatures, unpaid sessions, currency and expiry events.
- All migrations plus seed applied successfully to isolated PostgreSQL 18 with Supabase auth-role bootstrap.
- SQL transaction tests passed: booking overlap rejection, unpriced service rejection, pricing, incorrect payment amount rejection, webhook deduplication (including different event IDs), inventory holds, overselling rejection, repeated expiry, anonymous data/RPC denial.
- Real concurrent database connections: exactly one reservation wins a shared appointment slot; exactly one order wins the final unit of stock.
- Browser: original logo, hair/default tab, service catalogue, €65→€75 length change, Escape-to-close, disabled add-to-bag when variants/stock unknown, unavailable appointment handling, persistent cookie rejection and newsletter dismissal.
- Browser mobile viewport 430px: body/header width 430px, grid two columns of 187px, no horizontal overflow. This is a responsive preview, not a physical-device certification.
- Next.js type-check and Webpack production build. Turbopack build workers were blocked by local sandbox port restrictions; the supported Webpack builder is selected in package scripts.
- Package advisory check identified a development-only Vitest advisory; patched from 4.1.11 to 4.1.12. Install audit then reported zero vulnerabilities.

Remaining external verification: hosted Supabase advisors/auth/storage; real Stripe test-mode checkout/wallet/refund/reconciliation; Resend sender verification, delivery webhooks, campaign sends and retries; production domain/SSL and approved business content. No real money was charged, no customer subscription was sent and no unrelated project was deployed.


Updated checks: 16 unit/handler tests and 10 Playwright tests passed (5 journeys × desktop/mobile). Lint and type-check passed. Isolated PostgreSQL migrations, RLS tests and real two-connection booking/stock races passed. Test email routing, reply-to, subject prefix preservation, template escaping, domain-verification gating and marketing consent withdrawal are covered by provider-mocked tests; no real messages were sent.

GitHub CI first passed lint/unit/types/build/schema tests, then exposed a Mac-only log directory in the parallel test harness. The harness now uses a portable `mktemp` directory; CI was rerun for the corrected branch.

Final GitHub validation passed for 03899fb: https://github.com/gtehair-png/gtewebsite/actions/runs/49407896063. Vercel built that commit successfully (Ready, 37 seconds). Hosted Hair and Appointments navigation verified at https://gtewebsite.vercel.app. Provider checkout/email verification remains blocked by missing private settings and hosted Supabase authorisation.

## Admin / automatic updates / Calendar release

Local checks passed for the December 15 administration update: lint, Next.js type generation/TypeScript, 24 unit/handler tests, production build and 14 Playwright checks across desktop Chrome and iPhone-sized Chromium. Browser tests use intercepted admin/catalogue APIs to verify editing a euro price, hiding a product and refreshing a separately open storefront without reloading. They also verify product selection/stock fields and the Google setup status. These browser fixtures do not verify hosted Supabase writes.

A fresh isolated PostgreSQL 18 database passed all schema/RLS/workflow checks plus Calendar queue tests: transactional enqueue, exclusive leases, stale-worker revision preservation, transient retry, cancellation acknowledgement, terminal-booking protection and no anonymous/authenticated access to credentials/jobs. Separate simultaneous booking and last-unit inventory tests each produced exactly one winner.

Google API requests are mocked in tests for deterministic creation, conflict retries, same-ID rescheduling and idempotent cancellation. AES-GCM tamper rejection and unauthorised Calendar endpoints are tested. No real Google events or customer messages were sent. Hosted Supabase activation, real administrator sign-in, actual image upload and business Calendar authorisation remain blocked on external setup. Vercel's configured public site origin was aligned to https://www.gtehair.co.uk to match the owner's current domain redirect.

## Hosted Supabase activation

After owner dashboard sign-in, project `wilwmrqltttyynruaokc` was confirmed empty. All 8 reviewed migrations and seed data committed atomically through the dashboard SQL editor; output: 1 product, 32 services, 8 version/hash ledger entries. A follow-up hosted query returned 0 public tables without RLS, `false` for anonymous customer SELECT, `false` for authenticated Calendar-credential SELECT, and 1 correctly configured catalogue bucket. The owner website Auth account count was 0; account creation/allowlisting remains pending.

A real server-client test succeeded against products, services and Storage. A real signed PUT of the unchanged branding image to a temporary setup-check object succeeded; unauthenticated public retrieval matched the original SHA-256. The temporary Storage object and temporary private-key files were removed. No product photograph or stock was fabricated, and no product row was changed by the upload test.

Production-only Vercel secrets were configured without displaying values. Public account signup and anonymous sign-in are disabled; email confirmation remains enabled. Supabase Site URL is https://www.gtehair.co.uk. Redeployment `dpl_5ePeGeWjt8QNNTx8vyMBxo9FYkkL` is Ready. Google client credentials and business authorisation still need setup; no actual Google events were created.
