# GTE Hair setup and launch

## Confirmed infrastructure and remaining access

Confirmed repository: `gtehair-png/gtewebsite`, initially empty. Confirmed Supabase project: `wilwmrqltttyynruaokc`, https://wilwmrqltttyynruaokc.supabase.co. Confirmed Stripe test account/domain: gtehair.co.uk. Resend sending domain: gtehair.co.uk. Notification and reply-to email: gtehair@gmail.com.

Private values must be entered directly in `.env.local` or deployment secret settings: `SUPABASE_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`. Public keys in `.env.example` are owner-supplied. Never place private values in `NEXT_PUBLIC_*` fields.

Supabase access currently needs authentication/authorisation to the named project. Vercel project `gtewebsite` is now deployed in team `gte-hair`, at https://gtewebsite.vercel.app. Manage its private environment variables in https://vercel.com/gte-hair/gtewebsite. The CLI still uses Brian, so re-authenticate/verify the intended team before CLI operations. Check the actual team/project before any deployment. GitHub write authentication may also be required.

Business information still required: actual product photograph/description/variants/stock; service durations and hours/breaks/blocks/buffers; prices for five ambiguous styles; trading identity, address, delivery/collection rules and approved legal/retention content. Original price-list and policy images plus the annotated Yeezy screenshot were not attached to this request, so source-image cross-checks remain pending.

## Supabase

Use a new empty project. Review and apply all SQL migrations in filename order, then `supabase/seed.sql`. CLI users can link the explicit project and use `supabase db push`; confirm the remote ID first. Do not copy the disposable test bootstrap into production.

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` directly in Vercel's environment settings. The service key is server-only. Configure Supabase site URL / allowed redirects for the deployed domain. Disable public account signup for an admin-only installation, invite the intended admins, and add their IDs to `admin_profiles` through trusted administrative access. Clients cannot self-grant admin access.

```sql
insert into public.admin_profiles(id) values ('THE_CONFIRMED_AUTH_USER_UUID');
```

Provision public product-image storage only after credentials are configured:

```sh
node --env-file=.env.local scripts/provision-storage.mjs
```

The `catalogue` bucket allows JPEG / PNG / WebP up to 5 MB. No public upload policy is created; uploads require server-verified admin access and a signed upload URL.

Use the admin dashboard to set product photographs/variants, stock, service durations, hours and approved business policies. Multiple windows per weekday model lunch breaks. Blocked dates are ISO instants with explicit offsets. Europe/Dublin handles daylight saving automatically. Example fields in the editor are examples, not published business hours.

`business_settings` keys:

- `booking`: `buffer_minutes`, `notice_hours`, `horizon_days`, online deposit defaults to 500 cents. Timezone is Europe/Dublin.
- `fulfilment`: `collection_enabled`, `delivery_enabled`, `delivery_cents`, `collection_instructions`. Both modes start disabled. Delivery is rejected without a configured rate/address.
- `policies`: `approved`, `version`. Booking holds are rejected until approved.
- `privacy`: `approved`, `content`, `business_identity`, `contact_email`, `retention_days`. No automatic retention deletion is enabled.
- `terms`, `returns`: `approved`, `content`. Publish owner-approved text before launch.
- `reminders`: `hours_before`, default 24.
- `email_templates`: owner-approved intro copy by message kind.
- `business`: owner-supplied contact and trading information.
- `inventory`: optional `low_stock_threshold`. Alerts stay disabled until a threshold is set.

All operational tables have RLS; anonymous/authenticated roles cannot access customer records. Public catalogue/availability is served through validated server handlers. Admin membership is checked from a database table after `auth.getUser()`, never from editable user metadata. All privileged RPCs use invoker permissions and are executable only by service_role. Run Supabase database advisors after applying the schema to the selected hosted project.

## Stripe

Use `sk_test_...` and `whsec_...`. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in Vercel. For local webhook forwarding use Stripe CLI `stripe listen --forward-to localhost:3200/api/webhooks/stripe` and its test signing secret.

Subscribe the endpoint `/api/webhooks/stripe` to:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `checkout.session.expired`
- `payment_intent.payment_failed` (records a failure notification without releasing an open checkout that can still be retried)
- `charge.refunded`

Checkout uses server-created EUR line items. Card wallets appear only where enabled and eligible in Stripe; validate them on supported devices in test mode. The confirmation URL never fulfills an order itself. Database fulfillment commits payment, booking/order status and notification jobs in one transaction.

Inventory is deducted once when checkout reserves stock, then restored exactly once on signed checkout expiry/failure. Booking holds remain exclusive until Stripe expiry is authoritative; a local clock alone never releases a potentially paid slot. A scheduler reconciles missing/late webhook events. A full refund does not silently restock hair or cancel an appointment: the admin authorises those separate business actions.

## Email and scheduler

Configure `RESEND_API_KEY`, `BOOKINGS_FROM_EMAIL`, `ORDERS_FROM_EMAIL`, `NEWSLETTER_FROM_EMAIL`, `ADMIN_NOTIFICATION_EMAIL`, `REPLY_TO_EMAIL`, `RESEND_WEBHOOK_SECRET`, and `CRON_SECRET`. The supplied sender addresses and gtehair@gmail.com defaults are in `.env.example`. Keep `EMAIL_TEST_MODE=true` and `EMAIL_TEST_RECIPIENT=gtehair@gmail.com` until approval. Verify the Resend domain before recording `RESEND_DOMAIN_VERIFIED=true` and enabling customer mail. Register `/api/webhooks/resend` with Resend for delivered/delayed/bounced/complained/failed email events. It verifies Svix headers against the raw body and records provider delivery state.

`/api/cron` requires `Authorization: Bearer CRON_SECRET`. The included Vercel Hobby-compatible schedule runs daily at 07:00 UTC. For prompt retry / recovery, use an approved scheduler every 5–10 minutes; paid scheduling must be approved by the owner. Stripe webhooks trigger immediate confirmation sends independently of the scheduler. Pending/sending retries beyond the provider's idempotency window become failed jobs for manual review.

Newsletter verification lasts 24 hours. Consent is recorded separately from order/booking receipts. Campaigns target verified subscribers and recheck consent before sending. Unsubscribe tokens remain valid across later campaigns. Resends use a new intentional job; automatic retry keys stay stable. Never export subscriber lists to an unapproved marketing provider.

## GitHub and Vercel

Create/link only the owner-confirmed GitHub repository and Vercel team. No other workspace project should be reused. Root directory is this project. Build command: `npm run build`. Install: `npm ci`. Configure all environment values through Vercel settings, without committing `.env.local`.

Deploy a **test-mode preview** first. Set `NEXT_PUBLIC_SITE_URL` to its actual origin (needed for origin validation, checkout returns, verification links and emails), redeploy, then run all provider tests. If the preview is protected, email recipients and Stripe/Resend webhooks still need an appropriately accessible test endpoint; never disable protection blindly. Set the intended production origin before the final build and verify Supabase redirects.

## Mandatory integration verification before launch

- Product purchase through Stripe test checkout, correct delivery amount and stock handling.
- Two customers competing for the last item; no negative stock.
- €5 appointment deposit, calculated remaining balance and actual Dublin calendar availability.
- Two simultaneous appointment checkouts for one slot, plus abandoned and expired sessions.
- Invalid signature, delayed/duplicate webhook, payment failure and full refund events.
- Customer and business receipts, appointment reminder, reschedule/cancel/dispatch emails, email bounce/failure retry and recovery.
- Subscription verification/duplicate address, explicit consent, withdrawal, old-campaign unsubscribe links and campaign suppression after withdrawal.
- Two separate admin and non-admin accounts, direct API access denial, stock edits and signed image upload.
- Customer data export and retention-aware anonymisation using non-production records.
- Keyboard, mobile, cookie preference persistence, bag persistence, and phone payment wallet checks.

These provider tests cannot be claimed complete without the selected accounts and test credentials.


## Phase history and external verification

Commits are grouped by frontend, schema/authentication, commerce/booking, email, administration and validation/deployment preparation. All provider credentials remain blank in the committed example. A feature-branch push is attempted only to the owner's named repository; no force push, branch deletion, production database or DNS replacement is permitted.

Required Gmail rule prefixes are generated at transaction time: `GTE Hair | New Booking`, `GTE Hair | New Order`, `GTE Hair | Payment Received`, `GTE Hair | Cancellation`, `GTE Hair | Appointment Rescheduled`, `GTE Hair | New Subscriber`, `GTE Hair | Low Stock`, `GTE Hair | Refund`. Test mode appends `[TEST]` without changing the prefix. Welcome emails and verified-subscriber notifications are queued atomically on verification.

Additional schema entities include inventory reservations, fulfilments, refunds, booking policy versions/acceptances, verification tokens and audit logs. `email_logs` holds durable job/delivery state, with a security-invoker `email_outbox` view for pending work rather than a second independently mutable queue.


## Verified hosted release

Vercel team GTE HAIR (`gte-hair`), project `gtewebsite`, deployment `dpl_12a4H5UaFKHjnj2L1UrwizjyztZX`, commit `03899fb`, Ready after a 37-second build. Public alias: https://gtewebsite.vercel.app. GitHub validation for this code passed: https://github.com/gtehair-png/gtewebsite/actions/runs/49407896063.

The hosted storefront and shareable Appointments route were checked interactively. This release intentionally has no private provider credentials and cannot accept orders or deposits yet. Domain DNS was not changed. Continue with Supabase authorisation/migration inspection, private environment values, admin setup, real inventory/hours and provider test journeys before launch approval.

## Product, appointment and Google Calendar administration

The two primary admin sections are **Hair Products** and **Appointments**. Create/edit products with euro prices, attach a photograph in the product editor, then Save Record. Publishing requires `active`; variants/stock live under **Variants & Stock** with a product selector. Hidden products and variants do not appear in the public catalogue. Appointments includes services, length options, working windows, blocked dates and Calendars. Removing a block immediately restores eligible availability. No stock, duration or opening hours are invented.

Public pages query Supabase on visits. Already-open storefronts refresh the public catalogue every 15 seconds while visible and on focus; appointment slot lists also refresh. Selected products use refreshed prices/stock. The server still validates all prices and availability at checkout. Both `https://gtehair.co.uk` and `https://www.gtehair.co.uk` are accepted as the explicitly owned production origins.

Apply the `admin_calendar_sync` migration after the earlier migrations. It adds private encrypted connection storage, a durable per-appointment queue and transactional triggers. Neither token storage nor sync state is exposed to public Supabase roles. The admin status endpoint returns safe job metadata only.

To activate Calendar:

1. In a business-owned Google Cloud project, enable the Google Calendar API and create a Web Application OAuth client. Configure the consent screen and authorise the intended business account. Request only `https://www.googleapis.com/auth/calendar.events.owned`. Google's external Testing mode may expire refresh tokens after seven days; configure the consent app appropriately for ongoing use and complete Google's required review where applicable.
2. Add **both** exact redirect URIs if both site hosts are used: `https://gtehair.co.uk/api/admin/google/callback` and `https://www.gtehair.co.uk/api/admin/google/callback`. The runtime uses `NEXT_PUBLIC_SITE_URL` as the callback origin; start authorisation on that origin to keep the state cookie and administrator session together. Prefer the selected canonical host `https://www.gtehair.co.uk` now that apex redirects there.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `CALENDAR_TOKEN_ENCRYPTION_KEY` in Vercel server environment settings; redeploy. Generate the encryption key once with `openssl rand -hex 32`, store it securely and keep it stable. Reconnect Google if the encryption key is rotated.
4. Sign in at `/admin/calendar`, click **Connect Google Calendar**, select the business account and approve the grant. This connection is independent of the chat's Google plugin. OAuth uses PKCE, expiring encrypted HttpOnly state bound to the initiating administrator, and server-side role verification on callback. The refresh token is encrypted using AES-256-GCM in Supabase; access tokens remain server-side.
5. Newly confirmed online/manual bookings queue transactionally and trigger sync after the response. The post-response work is best effort; the durable database queue and protected cron provide recovery. Reschedules update the same deterministic event ID; cancellations remove the event. Failed syncs stay queued, retry through `/api/cron`, and can be retried using **Sync Now**. The included daily Hobby cron is a fallback; prompt retries require an approved external scheduler calling the protected cron endpoint more frequently. A Google outage never rolls back a saved booking or verified payment.
6. Only service, booking reference and Dublin-time start/end are copied to private events in the connected account's primary calendar. Customer contact data, payment details and free-text notes are excluded. There are no attendees or Google invitation emails. Editing Google events does not edit Supabase or block website slots; scheduling changes must be made in GTE Hair administration. Disconnect stops future sync and leaves existing events; revoke the grant in Google Account permissions to withdraw provider access.

Test a confirmed booking, reschedule, cancellation, duplicate webhook and revoked-Google-access retry before considering the live integration verified. Never report these provider checks as passed based only on mocked API tests.


## Hosted database bootstrap record (December 15)

The owner signed in to the dashboard for `wilwmrqltttyynruaokc`. The public schema was inspected and contained no tables/views or migration history. All eight reviewed migrations and seed data were applied atomically through the SQL Editor. The final result was 1 product, 32 services and 8 recorded versions. `public.gte_schema_migrations` records each exact filename/version/SHA-256 and is RLS-protected, with no public role access. Supabase CLI migration history was not fabricated: before the first future CLI `db push`, authenticate/link this exact project and use the supported migration-history repair workflow to mark these verified versions applied. Do not blindly replay the initial migrations.

The `catalogue` bucket was created with public image serving, a 5 MB limit and JPEG/PNG/WebP restrictions. No public upload policy was added. The existing project secret was transferred into Vercel's server-only production variable without displaying its value; a real service-client check confirmed catalogue counts and bucket access. Private scheduler/encryption settings were generated and configured for production, preserving any existing values. Website administrator account creation and explicit allowlisting remain required; signing into the Supabase dashboard is a separate account from the website Auth user.
