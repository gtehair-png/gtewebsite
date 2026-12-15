import { z } from "zod";
export const environmentSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3200"),
  BUSINESS_NAME: z.string().default("GTE Hair"),
  BUSINESS_CURRENCY: z.literal("EUR").default("EUR"),
  BUSINESS_TIMEZONE: z.literal("Europe/Dublin").default("Europe/Dublin"),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_WEBHOOK_SECRET: z.string().optional(),
  BOOKINGS_FROM_EMAIL: z
    .string()
    .default("GTE Hair Bookings <bookings@gtehair.co.uk>"),
  ORDERS_FROM_EMAIL: z
    .string()
    .default("GTE Hair Orders <orders@gtehair.co.uk>"),
  NEWSLETTER_FROM_EMAIL: z
    .string()
    .default("GTE Hair Updates <updates@gtehair.co.uk>"),
  ADMIN_NOTIFICATION_EMAIL: z.email().default("gtehair@gmail.com"),
  REPLY_TO_EMAIL: z.email().default("gtehair@gmail.com"),
  EMAIL_TEST_MODE: z.enum(["true", "false"]).default("true"),
  EMAIL_TEST_RECIPIENT: z.email().default("gtehair@gmail.com"),
  ENABLE_LIVE_PAYMENTS: z.enum(["true", "false"]).default("false"),
  RESEND_DOMAIN_VERIFIED: z.enum(["true", "false"]).default("false"),
  CRON_SECRET: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  CALENDAR_TOKEN_ENCRYPTION_KEY: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});
export function env() {
  const result = environmentSchema.safeParse(
    Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")),
  );
  if (!result.success)
    throw new Error(
      `Invalid environment configuration: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  return result.data;
}
export function required(name: keyof z.infer<typeof environmentSchema>) {
  const value = env()[name];
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}
