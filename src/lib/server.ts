import "server-only";
import { env, required } from "./env";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import Stripe from "stripe";
import { createHash } from "node:crypto";
export const configured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY,
  );
export function db() {
  if (!configured())
    throw new Error(
      "The booking and shop services are being configured. Please try again later.",
    );
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export function stripe() {
  const key = required("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Payments are not available yet.");
  if (!key.startsWith("sk_test_") && env().ENABLE_LIVE_PAYMENTS !== "true")
    throw new Error("Live payments have not been approved.");
  return new Stripe(key);
}
export function site() {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200";
}
export async function authClient() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (values) => {
          try {
            values.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {
            /* Server component cookies are read-only. */
          }
        },
      },
    },
  );
}
export async function requireAdmin() {
  if (!configured()) throw new Error("Administration is not configured.");
  const auth = await authClient();
  const { data, error } = await auth.auth.getUser();
  if (error || !data.user) throw new Error("Sign in required");
  const { data: admin } = await db()
    .from("admin_profiles")
    .select("id")
    .eq("id", data.user.id)
    .eq("active", true)
    .single();
  if (!admin) throw new Error("Administrator access required");
  return data.user;
}
export async function rpc<T = unknown>(
  name: string,
  args: Record<string, unknown> = {},
) {
  const { data, error } = await db().rpc(name, args);
  if (error)
    throw new Error(
      error.code === "P0001"
        ? error.message
        : "The database service is temporarily unavailable. Please try again.",
    );
  return data as T;
}
export async function limit(request: Request, bucket: string, max = 15) {
  const ip =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    "local";
  const key = createHash("sha256").update(`${bucket}:${ip}`).digest("hex");
  if (!(await rpc<boolean>("rate_limit", { p_key: key, p_max: max })))
    throw new Error("Too many requests. Please try again shortly.");
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const configuredOrigin = new URL(site());
  const allowed = new Set([configuredOrigin.origin]);
  if (["gtehair.co.uk", "www.gtehair.co.uk"].includes(configuredOrigin.hostname)) {
    allowed.add("https://gtehair.co.uk");
    allowed.add("https://www.gtehair.co.uk");
  }
  if (!origin || !allowed.has(origin))
    throw new Error("Request origin is not allowed");
}
