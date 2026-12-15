import { db, stripe, rpc } from "@/lib/server";
import { deliverEmails } from "@/lib/email";
import { safeSyncCalendar } from "@/lib/google-calendar";
export async function GET(request: Request) {
  if (
    !process.env.CRON_SECRET ||
    request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`
  )
    return new Response("Unauthorized", { status: 401 });
  const calendar = await safeSyncCalendar();
  try {
    // A hold is released only after authoritative Stripe expiry. A delayed webhook can never free a paid slot.
    for (const [table, kind, status] of [
      ["orders", "order", "pending"],
      ["appointment_reservations", "booking", "held"],
    ]) {
      const { data } = await db()
        .from(table)
        .select("id,stripe_session,created_at")
        .eq("status", status)
        .lt("created_at", new Date(Date.now() - 40 * 60000).toISOString())
        .limit(100);
      for (const row of data || []) {
        if (!row.stripe_session) {
          await rpc("expire_checkout", { p_kind: kind, p_id: row.id });
          continue;
        }
        const session = await stripe().checkout.sessions.retrieve(
          row.stripe_session,
        );
        if (session.status === "expired")
          await rpc("expire_checkout", { p_kind: kind, p_id: row.id });
        else if (session.payment_status === "paid")
          await rpc("settle_checkout", {
            p_event: `reconcile:${session.id}`,
            p_type: "reconciliation",
            p_session: session.id,
            p_intent:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id,
            p_kind: kind,
            p_id: row.id,
            p_amount: session.amount_total,
          });
      }
    }
    await rpc("queue_reminders");
    await rpc("queue_alerts");
    return Response.json({ ...await deliverEmails(), calendar });
  } catch {
    return Response.json(
      { error: "Scheduled processing failed; inspect provider logs." },
      { status: 500 },
    );
  }
}
