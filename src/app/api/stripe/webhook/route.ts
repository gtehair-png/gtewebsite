import { after, NextResponse } from "next/server";
import { stripe, db, rpc } from "@/lib/server";
import { deliverEmails } from "@/lib/email";
import { safeSyncCalendar } from "@/lib/google-calendar";
import type Stripe from "stripe";
export async function POST(request: Request) {
  let event: Stripe.Event;
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature || !process.env.STRIPE_WEBHOOK_SECRET)
      return new Response("Missing webhook configuration", { status: 400 });
    event = stripe().webhooks.constructEvent(
      await request.text(),
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    if (
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
      ].includes(event.type)
    ) {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status === "paid") {
        if (
          s.currency !== "eur" ||
          !s.metadata?.record_id ||
          !["order", "booking"].includes(s.metadata.kind)
        )
          throw new Error("Invalid payment");
        await rpc("settle_checkout", {
          p_event: event.id,
          p_type: event.type,
          p_session: s.id,
          p_intent:
            typeof s.payment_intent === "string"
              ? s.payment_intent
              : s.payment_intent?.id,
          p_kind: s.metadata.kind,
          p_id: s.metadata.record_id,
          p_amount: s.amount_total,
        });
      }
    } else if (
      [
        "checkout.session.expired",
        "checkout.session.async_payment_failed",
      ].includes(event.type)
    ) {
      const s = event.data.object as Stripe.Checkout.Session;
      if (
        s.metadata?.record_id &&
        ["order", "booking"].includes(s.metadata.kind)
      )
        await rpc("expire_checkout", {
          p_kind: s.metadata.kind,
          p_id: s.metadata.record_id,
        });
    } else if (event.type === "payment_intent.payment_failed") {
      const intent = event.data.object as Stripe.PaymentIntent;
      if (
        intent.metadata?.record_id &&
        ["order", "booking"].includes(intent.metadata.kind)
      )
        await rpc("notify_payment_failure", {
          p_event: event.id,
          p_kind: intent.metadata.kind,
          p_id: intent.metadata.record_id,
        });
    } else if (event.type === "charge.refunded") {
      const c = event.data.object as Stripe.Charge;
      if (c.refunded) {
        const { error } = await db().rpc("record_refund", {
          p_event: event.id,
          p_intent:
            typeof c.payment_intent === "string"
              ? c.payment_intent
              : c.payment_intent?.id,
        });
        if (error) throw error;
      }
    }
    if (event.type === "checkout.session.async_payment_failed") {
      const failed = event.data.object as Stripe.Checkout.Session;
      if (failed.metadata?.record_id)
        await rpc("notify_payment_failure", {
          p_event: event.id,
          p_kind: failed.metadata.kind,
          p_id: failed.metadata.record_id,
        });
    }
    after(async () => { await safeSyncCalendar(); });
    await deliverEmails();
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Event processing failed; retry required." },
      { status: 500 },
    );
  }
}
