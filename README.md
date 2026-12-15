# GTE Hair

A Next.js / TypeScript website for hair orders and hairstyling appointments, with Supabase, Stripe Checkout and Resend integrations.

## Run locally

Requires Node.js 22+ and npm. The checked-in lockfile pins dependencies.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3200. Without provider credentials, the actual owner-confirmed catalogue is available for preview. Payments, subscriptions and administrator operations fail closed; there are no simulated successful purchases or bookings.

The original `public/gte-hair-comb-logo.png` is a byte-for-byte copy of the supplied `GTE Hair Comb Logo.png`. It is never cropped, redrawn or recoloured. Header pink `#c26487` was sampled from its top edge. The referenced annotated Yeezy screenshot was not available in the supplied attachment; layout follows the written specification.

## Features implemented

- White, monospaced responsive storefront; centred original logo on pink; HAIR / APPOINTMENTS tabs; keyboard-accessible native dialog menu and bag.
- Exactly one confirmed product: PREMIUM X-PRESSION, €37 regular / €30 sale. A clearly labelled photograph placeholder is used. No stock or variants are fabricated.
- All 32 supplied service entries. Five ambiguous prices remain NULL. Durations and business hours are intentionally unconfigured. Configurable length surcharges are stored in `service_options`.
- Persistent guest bag, server-authoritative totals and inventory reservations, Stripe-hosted EUR checkout. Eligible card wallets are managed through Stripe. No raw card data is stored.
- Dublin-time availability, working windows (including breaks), blocks/holidays, service durations, buffers, transactional holds and PostgreSQL exclusion constraints prevent overlapping appointments.
- €5 deposit checkout, policy consent audit and webhook-authoritative confirmation. Manual administrator bookings record no online deposit and leave the full balance due.
- Verified, idempotent Stripe webhook processing; abandoned checkout recovery; full refunds through Stripe with signed refund-event reconciliation.
- Admin authentication with Supabase `getUser()` plus a server-verified admin allowlist. Catalogue, photography, variants, stock adjustments, services, hours, blocks, fulfilment, balances, appointment changes, subscribers and email logs are managed privately. Products, variants, stock and services use labelled form fields; nested business configuration is editable as JSON data.
- Atomic notification outbox, Resend idempotency, bounded retries, delivery/bounce/complaint logging, reminders, optional low-stock alerts and failed-payment notifications. Cases outside the email provider's idempotency window require manual review rather than risking duplicate mail.
- Explicit newsletter consent, expiring email verification, verified-only campaigns, unsubscribe links / one-click headers, and suppression of queued marketing after withdrawal.
- Cookie preference persistence / withdrawal; nonessential tracking is off by default. No analytics or advertising SDK is installed. Future trackers must pass `trackingAllowed` and respond to `gte-consent-change`.
- Customer data export and retention-aware anonymisation behind verified admin access. No retention period is invented. Terms, privacy and returns content is editable and clearly marked for owner approval when absent.
- Metadata, accurate product JSON-LD, sitemap, robots exclusions for admin, signed uploads and server-only credentials.

## Project structure

- `src/app/`: pages and API route handlers.
- `src/components/`: storefront, bag, booking flow, consent / newsletter panels and admin UI.
- `src/lib/`: confirmed catalogue, validation, server-only integrations and email templates.
- `supabase/migrations/`: schema, RLS/grants and atomic operational functions.
- `supabase/seed.sql`: confirmed business catalogue; no fictitious stock or availability.
- `tests/`: validation, webhook signature and database/concurrency tests.
- `docs/LAUNCH.md`: exact provider setup and business inputs required.

## Validation

```sh
npm test
npm run typecheck
npm run build
```

`build` deliberately uses the supported Webpack builder: local Turbopack workers were blocked by this computer's execution environment.

Database tests require a **fresh, disposable local PostgreSQL database** (with btree_gist and pgcrypto). The harness bootstraps minimal Supabase auth roles locally; production Supabase already provides them.

```sh
GTE_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/EMPTY_DB npm run test:db
GTE_TEST_DATABASE_URL=postgresql://USER@127.0.0.1:PORT/EMPTY_DB bash scripts/test-concurrency.sh
```

The scripts refuse non-local database URLs. The concurrency fixture is destructive to its disposable test database's availability settings, so do not use a development database containing customer records. Each fresh run needs an empty database. The suite covers concurrent last-unit orders, overlapping bookings, price mismatches, replayed webhooks, repeated expiry and anonymous access isolation.

## Deployment state

This project is implemented and tested locally on branch `codex/gte-hair`, with origin `https://github.com/gtehair-png/gtewebsite`. The remote was inspected and is empty. The owner selected Supabase project `wilwmrqltttyynruaokc`, Stripe test account gtehair.co.uk, Resend gtehair.co.uk and canonical domain https://gtehair.co.uk. Hosted Supabase access currently returns permission denied and its CLI access token is invalid; the Vercel plugin connection is present but its team-list calls report an unavailable tool, while the CLI still uses the unrelated Brian account. Vercel project `gte-hair/gtewebsite` has now been created through the owner-authenticated browser and deployed at https://gtewebsite.vercel.app. Private payment/email/database secrets remain required to activate the backend. Real payment and email end-to-end testing must be completed against their test environments before launch. Live Stripe keys are rejected unless the owner explicitly approves and sets `ENABLE_LIVE_PAYMENTS=true`.

See `docs/VERIFICATION.md` for checks and limits. Nothing in this project changes any Ruuwm, Bluruwm or North Islands deployment.


## Owner-selected business configuration

- Repository: https://github.com/gtehair-png/gtewebsite (initially empty; no existing code/branches to preserve).
- Canonical site: https://gtehair.co.uk.
- Supabase: `wilwmrqltttyynruaokc`; public project/key values are in `.env.example`. `SUPABASE_SECRET_KEY` stays in secure server settings.
- Test Stripe account: gtehair.co.uk; `ENABLE_LIVE_PAYMENTS=false` by default.
- Sender addresses: bookings@gtehair.co.uk, orders@gtehair.co.uk, updates@gtehair.co.uk. Reply-to and administrator: gtehair@gmail.com.
- `EMAIL_TEST_MODE=true` redirects every outgoing message to `EMAIL_TEST_RECIPIENT` (gtehair@gmail.com), including customer and newsletter mail. Live customer sending additionally requires verified domain flag `RESEND_DOMAIN_VERIFIED=true` after actual verification; it is not a substitute for provider verification.
- `npm run check:env` lists missing variable **names only**, never values.
- Public routes include `/hair`, `/hair/[slug]`, `/appointments`, `/price-list`, `/booking-policies`, `/checkout`, `/checkout/success`, `/checkout/cancelled`, `/contact`, `/delivery-returns`, `/privacy`, `/terms`, `/newsletter/verify`, `/newsletter/unsubscribe`; some are documented redirects to the equivalent functional screens. Administrator section URLs are supported under `/admin/[section]`.
- Required Stripe endpoint: `/api/webhooks/stripe`; Resend endpoint: `/api/webhooks/resend`. Legacy internal paths are equivalent aliases.

Run `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`, then `npm run test:e2e`. Playwright's browser install is `npx playwright install chromium`.


## Product and appointment administration update

The admin interface now groups **Hair Products** (products, attached photographs, euro pricing, variants/stock, publishing) and **Appointments** (services, durations, hours, blocks, bookings and calendars). Open storefronts refresh published catalogue data and availability every 15 seconds while visible and on focus. Public requests only receive active variants.

Google Calendar sync is implemented using a separate website OAuth connection, PKCE, encrypted refresh tokens and a transactional retry queue. Confirmed bookings, reschedules and cancellations synchronise to private events in the connected business account's primary calendar. Google-side edits are not imported. See [setup instructions](docs/LAUNCH.md#product-appointment-and-google-calendar-administration).

**Activation status:** the empty hosted Supabase project has now received all 8 migrations and the confirmed catalogue through the owner-authenticated SQL editor. All public tables have RLS; anonymous customer access and authenticated Calendar-token access were verified denied. The catalogue bucket and real server connection passed checks. `SUPABASE_SECRET_KEY`, `CRON_SECRET` and `CALENDAR_TOKEN_ENCRYPTION_KEY` are stored privately in Vercel production settings. The owner still needs a website Auth account and admin allowlist entry; Google OAuth client credentials/consent remain unconfigured. Tests use an isolated PostgreSQL database and mocked Google/browser API boundaries; they do not prove live provider integration.
