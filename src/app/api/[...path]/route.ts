import { after, NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import {
  db,
  configured,
  stripe,
  rpc,
  site,
  sameOrigin,
  limit,
  authClient,
  requireAdmin,
} from "@/lib/server";
import {
  checkout,
  newsletter,
  productInput,
  serviceInput,
} from "@/lib/validation";
import { deliverEmails } from "@/lib/email";
import { safeSyncCalendar } from "@/lib/google-calendar";
export const runtime = "nodejs";
const hash = (x: string) => createHash("sha256").update(x).digest("hex");
async function handler(request: Request, path: string) {
  if (
    request.method === "GET" &&
    !["availability", "admin/data", "admin/export", "admin/payment-status", "catalogue"].includes(path)
  )
    return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
  if (request.method === "POST") sameOrigin(request);
  const body = request.method === "POST" ? await request.json() : {};
  if (path === "catalogue") {
    const { catalogue } = await import("@/lib/data");
    return NextResponse.json(await catalogue());
  }
  if (path === "availability") {
    const u = new URL(request.url);
    const service = z.string().max(200).parse(u.searchParams.get("service"));
    const day = z.iso.date().parse(u.searchParams.get("day"));
    if (!configured())
      return NextResponse.json({
        slots: [],
        message:
          "Appointment times will open once working hours and service durations are confirmed.",
      });
    await limit(request, "availability", 60);
    return NextResponse.json({
      slots: await rpc("available_slots", { p_service: service, p_day: day }),
    });
  }
  if (path === "checkout") {
    await limit(request, "checkout", 10);
    const input = checkout.parse(body);
    const payments = stripe();
    let record: {
      id: string;
      status: string;
      total_cents: number;
      deposit_cents: number;
      stripe_session: string | null;
    };
    if (input.kind === "booking") {
      record = await rpc("reserve_appointment", {
        p_key: input.key,
        p_service: input.service_id,
        p_start: input.start,
        p_long: input.long,
        p_customer: input.customer,
        p_policy_version: input.policy_version,
      });
    } else {
      if (
        new Set(input.items.map((i) => i.variant_id)).size !==
        input.items.length
      )
        throw new Error("Merge duplicate items in the bag.");
      record = await rpc("reserve_order", {
        p_key: input.key,
        p_items: input.items,
        p_customer: input.customer,
        p_fulfilment: input.fulfilment,
        p_address: input.address || null,
      });
    }
    if (record.stripe_session) {
      const session = await payments.checkout.sessions.retrieve(
        record.stripe_session,
      );
      if (session.status !== "open" || !session.url)
        throw new Error("This checkout has ended. Please start again.");
      return NextResponse.json({ url: session.url });
    }
    if (!["held", "pending"].includes(record.status))
      throw new Error("This checkout has ended.");
    let session;
    try {
      session = await payments.checkout.sessions.create(
        {
          mode: "payment",
          customer_email: input.customer.email,
          client_reference_id: record.id,
          line_items: [
            {
              price_data: {
                currency: "eur",
                unit_amount:
                  input.kind === "booking"
                    ? record.deposit_cents
                    : record.total_cents,
                product_data: {
                  name:
                    input.kind === "booking"
                      ? `GTE HAIR · ${record.deposit_cents / 100} EUR appointment deposit`
                      : "GTE HAIR · Hair order",
                },
              },
              quantity: 1,
            },
          ],
          metadata: { kind: input.kind, record_id: record.id },
          payment_intent_data: {
            metadata: { kind: input.kind, record_id: record.id },
          },
          expires_at: Math.floor(Date.now() / 1000) + 1800,
          success_url: `${site()}/confirmation?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${site()}/checkout/cancelled`,
        },
        { idempotencyKey: `${input.kind}:${record.id}` },
      );
    } catch {
      await rpc("expire_checkout", { p_kind: input.kind, p_id: record.id });
      throw new Error(
        "Payment could not be started. Your reservation has been released.",
      );
    }
    const table =
      input.kind === "booking" ? "appointment_reservations" : "orders";
    const { error } = await db()
      .from(table)
      .update({ stripe_session: session.id })
      .eq("id", record.id);
    if (error) {
      await payments.checkout.sessions.expire(session.id);
      await rpc("expire_checkout", { p_kind: input.kind, p_id: record.id });
      throw new Error("Payment could not be started. Please try again.");
    }
    return NextResponse.json({ url: session.url });
  }
  if (path === "newsletter") {
    await limit(request, "newsletter", 5);
    const v = newsletter.parse(body);
    if (!process.env.RESEND_API_KEY || !process.env.NEWSLETTER_FROM_EMAIL)
      throw new Error("Email subscriptions are not open yet.");
    const token = randomBytes(32).toString("hex"),
      unsub = randomBytes(32).toString("hex");
    const { data: existing } = await db()
      .from("newsletter_subscribers")
      .select("id,status")
      .eq("email", v.email)
      .maybeSingle();
    if (!existing || existing.status !== "verified") {
      const { data, error } = await db()
        .from("newsletter_subscribers")
        .upsert(
          {
            email: v.email,
            verify_hash: hash(token),
            unsubscribe_hash: hash(unsub),
            status: "pending",
            verify_expires_at: new Date(Date.now() + 86400000).toISOString(),
          },
          { onConflict: "email" },
        )
        .select("id")
        .single();
      if (error) throw new Error("Subscription could not be saved.");
      await db().from("consent_records").insert({
        subject: data.id,
        purpose: "newsletter",
        version: "1",
        accepted: true,
      });
      await db()
        .from("email_logs")
        .insert({
          dedupe_key: `verify:${token}`,
          recipient: v.email,
          kind: "newsletter",
          subject: "CONFIRM YOUR GTE HAIR SUBSCRIPTION",
          payload: { token },
        });
      await deliverEmails();
    }
    return NextResponse.json({
      message:
        "If your address needs verification, a confirmation email will be sent. Please check your inbox.",
    });
  }
  if (path === "admin/login") {
    await limit(request, "login", 5);
    const v = z
      .object({ email: z.email(), password: z.string().min(1).max(200) })
      .parse(body);
    const auth = await authClient();
    const { error } = await auth.auth.signInWithPassword(v);
    if (error) throw new Error("Unable to sign in. Check your credentials.");
    try {
      await requireAdmin();
    } catch {
      await auth.auth.signOut();
      throw new Error("Administrator access required");
    }
    return NextResponse.json({ ok: true });
  }
  if (path.startsWith("admin/")) {
    await requireAdmin();
    if (path === "admin/logout") {
      await (await authClient()).auth.signOut();
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/payment-status") {
      const account = await stripe().accounts.retrieveCurrent();
      const live = process.env.STRIPE_SECRET_KEY?.startsWith("sk_live_") === true;
      return NextResponse.json({
        mode: live ? "live" : "test",
        accountId: account.id,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        publishableMode: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_live_") ? "live" : "test",
        webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
        customerEmailsEnabled: process.env.EMAIL_TEST_MODE === "false" && process.env.RESEND_DOMAIN_VERIFIED === "true",
      }, {headers: {"Cache-Control": "no-store"}});
    }
    if (path === "admin/data") {
      const tables = [
        "customers",
        "products",
        "product_variants",
        "services",
        "service_options",
        "business_hours",
        "blocked_dates",
        "business_settings",
        "orders",
        "appointments",
        "appointment_reservations",
        "payments",
        "newsletter_subscribers",
        "email_logs",
        "inventory_movements",
        "inventory_reservations",
        "fulfilments",
        "refunds",
        "booking_policy_versions",
        "booking_policy_acceptances",
        "admin_audit_logs",
      ];
      const result: Record<string, unknown> = {};
      await Promise.all(
        tables.map(async (t) => {
          const { data, error } = await db().from(t).select("*").limit(300);
          if (error) throw error;
          result[t] = data;
        }),
      );
      result._overview = [await rpc("admin_overview")];
      result.calendar = result.appointment_reservations;
      return NextResponse.json(result);
    }
    if (path === "admin/save") {
      const type = z
        .enum([
          "products",
          "customers",
          "services",
          "service_options",
          "business_hours",
          "product_variants",
          "business_settings",
        ])
        .parse(body.table);
      let value: Record<string, unknown> = {};
      if (type === "customers") {
        const v = z
          .object({
            id: z.uuid(),
            name: z.string().min(2).max(120),
            phone: z.string().max(30).nullable(),
          })
          .parse(body.value);
        const { error } = await db()
          .from("customers")
          .update({ name: v.name, phone: v.phone })
          .eq("id", v.id);
        if (error) throw new Error("Could not update customer.");
        return NextResponse.json({ ok: true });
      }
      if (type === "products") value = productInput.parse(body.value);
      if (type === "service_options")
        value = z
          .object({
            id: z.uuid().optional(),
            service_id: z.string().max(200),
            name: z.literal("long_length"),
            surcharge_cents: z.int().min(0).max(100000),
            active: z.boolean(),
          })
          .parse(body.value);
      if (type === "services") value = serviceInput.parse(body.value);
      if (type === "business_hours")
        value = z
          .object({
            id: z.uuid().optional(),
            weekday: z.int().min(0).max(6),
            opens: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
            closes: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
          })
          .parse(body.value);
      if (type === "product_variants") {
        const v = z
          .object({
            id: z.uuid().optional(),
            product_id: z.string().max(100),
            colour: z.string().max(100).nullable(),
            length: z.string().max(100).nullable(),
            active: z.boolean(),
            stock: z.int().min(0),
          })
          .parse(body.value);
        const { stock, ...rest } = v;
        const { data, error } = await db()
          .from(type)
          .upsert(rest)
          .select("id")
          .single();
        if (error) throw error;
        await rpc("adjust_stock", { p_variant: data.id, p_stock: stock });
        return NextResponse.json({ ok: true });
      }
      if (type === "business_settings")
        value = z
          .object({
            key: z.enum([
              "booking",
              "fulfilment",
              "policies",
              "privacy",
              "terms",
              "returns",
              "inventory",
              "business",
              "reminders",
              "email_templates",
            ]),
            value: z.record(z.string(), z.unknown()),
          })
          .parse(body.value);
      const { error } = await db().from(String(type)).upsert(value);
      if (error)
        throw new Error(error.code === "P0001" ? error.message : "The update could not be saved. Check the values.");
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/appointment") {
      const v = z
        .object({
          id: z.uuid(),
          action: z.enum(["cancel", "complete", "reschedule"]),
          start: z.iso.datetime({ offset: true }).optional(),
        })
        .parse(body);
      await rpc("manage_appointment", {
        p_id: v.id,
        p_action: v.action,
        p_start: v.start || null,
      });
      after(async () => { await safeSyncCalendar(); });
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/manual") {
      const v = z
        .object({
          key: z.uuid(),
          service_id: z.string(),
          start: z.iso.datetime({ offset: true }),
          long: z.boolean(),
          customer: z.object({
            name: z.string().min(2),
            email: z.email(),
            phone: z.string().min(6),
            notes: z.string().default(""),
          }),
        })
        .parse(body);
      const r = await rpc<{ id: string }>("reserve_appointment", {
        p_key: v.key,
        p_service: v.service_id,
        p_start: v.start,
        p_long: v.long,
        p_customer: v.customer,
        p_policy_version: (
          await db()
            .from("business_settings")
            .select("value")
            .eq("key", "policies")
            .single()
        ).data?.value.version,
      });
      const { error } = await db().rpc("confirm_manual", { p_id: r.id });
      if (error) throw error;
      after(async () => { await safeSyncCalendar(); });
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/block") {
      const v = z
        .object({
          start: z.iso.datetime({ offset: true }),
          end: z.iso.datetime({ offset: true }),
          reason: z.string().max(200),
        })
        .parse(body);
      await rpc("block_time", {
        p_start: v.start,
        p_end: v.end,
        p_reason: v.reason,
      });
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/unblock") {
      const id = z.uuid().parse(body.id);
      const { error } = await db().from("blocked_dates").delete().eq("id", id);
      if (error) throw new Error("Unable to remove blocked time.");
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/delete-hours") {
      const id = z.uuid().parse(body.id);
      await db().from("business_hours").delete().eq("id", id);
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/order") {
      const v = z
        .object({
          id: z.uuid(),
          status: z.enum(["dispatched", "completed"]),
          tracking: z.string().max(500),
        })
        .parse(body);
      const { error } = await db().rpc("fulfil_order", {
        p_id: v.id,
        p_status: v.status,
        p_tracking: v.tracking,
      });
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/refund") {
      const v = z
        .object({ payment_id: z.uuid(), confirmed: z.literal(true) })
        .parse(body);
      const { data: p } = await db()
        .from("payments")
        .select("*")
        .eq("id", v.payment_id)
        .eq("status", "paid")
        .single();
      if (!p) throw new Error("Paid transaction not found");
      await stripe().refunds.create(
        { payment_intent: p.stripe_payment_intent },
        { idempotencyKey: `refund:${p.id}` },
      );
      return NextResponse.json({
        message: "Refund requested. Stripe will confirm its status.",
      });
    }
    if (path === "admin/campaign") {
      const v = z
        .object({
          subject: z.string().min(1).max(150),
          text: z.string().min(1).max(10000),
          campaign: z.uuid(),
          confirmed: z.literal(true),
        })
        .parse(body);
      const count = await rpc("queue_campaign", {
        p_subject: v.subject,
        p_text: v.text,
        p_campaign: v.campaign,
      });
      await deliverEmails();
      return NextResponse.json({
        message: `Queued for ${count} verified subscribers.`,
      });
    }
    if (path === "admin/balance") {
      const v = z.object({ id: z.uuid(), cents: z.int().min(0) }).parse(body);
      await rpc("record_balance", { p_id: v.id, p_cents: v.cents });
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/history") {
      const email = z.email().parse(body.email);
      return NextResponse.json(await rpc("customer_data", { p_email: email }));
    }
    if (path === "admin/privacy") {
      const v = z
        .object({
          email: z.email(),
          action: z.enum(["export", "delete"]),
          identity_verified: z.literal(true),
        })
        .parse(body);
      if (v.action === "delete") {
        await rpc("anonymise_customer", { p_email: v.email });
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json(
        await rpc("customer_data", { p_email: v.email }),
      );
    }
    if (path === "admin/resend") {
      const id = z.uuid().parse(body.id);
      const { data: old } = await db()
        .from("email_logs")
        .select("*")
        .eq("id", id)
        .single();
      if (!old) throw new Error("Email not found");
      await db()
        .from("email_logs")
        .insert({
          dedupe_key: randomBytes(20).toString("hex"),
          recipient: old.recipient,
          kind: old.kind,
          subject: old.subject,
          payload: old.payload,
        });
      await deliverEmails();
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/export") {
      const { data, error } = await db()
        .from("newsletter_subscribers")
        .select("email,verified_at")
        .eq("status", "verified");
      if (error) throw error;
      const csv =
        "email,verified_at\n" +
        (data || [])
          .map((r) =>
            [r.email, r.verified_at]
              .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\n");
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition":
            'attachment; filename="verified-subscribers.csv"',
          "Cache-Control": "no-store",
        },
      });
    }
    if (path === "admin/unsubscribe") {
      const id = z.uuid().parse(body.id);
      await db()
        .from("newsletter_subscribers")
        .update({ status: "unsubscribed" })
        .eq("id", id);
      return NextResponse.json({ ok: true });
    }
    if (path === "admin/upload") {
      const v = z
        .object({
          filename: z.string().regex(/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i),
        })
        .parse(body);
      const path = `products/${randomBytes(10).toString("hex")}-${v.filename}`;
      const { data, error } = await db()
        .storage.from("catalogue")
        .createSignedUploadUrl(path);
      if (error) throw new Error("Image storage has not been configured.");
      return NextResponse.json({
        ...data,
        publicUrl: db().storage.from("catalogue").getPublicUrl(path).data
          .publicUrl,
      });
    }
  }
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
async function run(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const { path } = await context.params;
    const result = await handler(request, path.join("/"));
    result.headers.set("Cache-Control", "no-store");
    return result;
  } catch (e) {
    const message =
      e instanceof z.ZodError
        ? "Please check the information you entered."
        : e instanceof Error
          ? e.message
          : "Request could not be completed.";
    return NextResponse.json(
      { error: message },
      {
        status:
          message.includes("Sign in") || message.includes("Administrator")
            ? 401
            : 400,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
export const POST = run;
export const GET = run;
