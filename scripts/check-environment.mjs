const required = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "RESEND_WEBHOOK_SECRET",
  "CRON_SECRET",
];
const missing = required.filter((name) => !process.env[name]);
console.log(
  missing.length
    ? `Missing configuration: ${missing.join(", ")}`
    : "All required variable names are configured.",
);
console.log(
  `Payments: ${process.env.ENABLE_LIVE_PAYMENTS === "true" ? "LIVE APPROVAL FLAG SET" : "test mode required"}`,
);
console.log(
  `Email: ${process.env.EMAIL_TEST_MODE === "false" ? "customer sending enabled" : "restricted to authorised test recipient"}`,
);
if (
  process.env.STRIPE_SECRET_KEY &&
  !process.env.STRIPE_SECRET_KEY.startsWith("sk_test_") &&
  process.env.ENABLE_LIVE_PAYMENTS !== "true"
)
  throw new Error("Stripe key is not a test key; live payments are disabled.");
if (missing.length) process.exitCode = 1;
