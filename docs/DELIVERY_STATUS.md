# GTE Hair delivery status

Source: feature branch `codex/gte-hair` in this folder, origin `https://github.com/gtehair-png/gtewebsite`.

Implemented: responsive storefront with exact logo; 32-style catalogue; real server/SQL checkout and booking logic; secure admin; inventory and slot reservations; Stripe signed event handling; Resend durable outbox and signed delivery events; authorised test-recipient enforcement; consent and newsletter lifecycle; configurable policies/settings; reports, calendar and fulfilment operations; migrations/seed; unit, SQL/concurrency and Playwright suites; deployment documentation and CI.

Checks passed locally: production build, lint, type-check, 16 unit/handler tests, 10 Playwright desktop/mobile tests, SQL transaction/RLS tests and two-connection last-stock / shared-slot races. These checks are not a claim that hosted provider transactions were tested.

External blockers:

- The initial push was rejected under `bluruwm-cmyk`. The owner completed a separate sign-in as `gtehair-png`; `codex/gte-hair` is now published to the specified repository. No existing branch was overwritten. GitHub CI is being verified.
- Supabase project `wilwmrqltttyynruaokc` is identified but connected tools deny access and the Supabase CLI token is invalid. No hosted migrations were applied.
- Vercel's new plugin connection is present, but its account/team tools return an unavailable-tool error in this chat. The CLI remains signed in to `brianagbon02-8311`. No GTE Hair deployment is created under that unrelated account.
- Six private configuration values are absent: `SUPABASE_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`. Public keys/site/sender defaults are populated in `.env.example`.
- Provider test payments, refund events, hosted auth/storage/RLS advisors, verified Resend sender/delivery and real email sends remain untested. No money was charged and no real messages were sent.
- Product photograph/variants/stock, service durations/hours, five ambiguous service prices and approved business/legal content still need owner input. The original source images/reference screenshot were not attached for visual price/policy cross-checks.

Preview: http://localhost:3200. The independent test database can be stopped after checks; the preview uses the owner-confirmed catalogue with unavailable services clearly labelled until its hosted configuration is supplied. See `LAUNCH.md` for activation steps.
