import "server-only";
import { env } from "./env";
import { Resend } from "resend";
import { db, site } from "./server";
import { paidClientLocation } from "./paid-location";
import { policies, eur } from "./catalogue";
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function emailTemplate(title: string, lines: string[]) {
  return `<div style="font:15px monospace;color:#000;max-width:620px;margin:auto"><div style="background:#c26487;text-align:center"><img width="180" style="height:auto" src="${site()}/gte-hair-comb-logo.png" alt="GTE Hair"></div><h1 style="font-size:22px">${esc(title)}</h1>${lines.map((l) => `<p>${esc(l)}</p>`).join("")}<p>GTE HAIR · @gte_hair</p></div>`;
}
export async function deliverEmails() {
  if (!process.env.RESEND_API_KEY || !env().ORDERS_FROM_EMAIL)
    return { sent: 0, configured: false };
  if (
    env().EMAIL_TEST_MODE === "false" &&
    env().RESEND_DOMAIN_VERIFIED !== "true"
  )
    return {
      sent: 0,
      configured: false,
      reason: "Verify gtehair.co.uk before enabling customer email.",
    };
  const client = new Resend(process.env.RESEND_API_KEY);
  const { data: jobs, error } = await db().rpc("claim_emails");
  if (error) throw error;
  const { data: templateSettings } = await db()
    .from("business_settings")
    .select("value")
    .eq("key", "email_templates")
    .maybeSingle();
  const templates = templateSettings?.value || {};
  let sent = 0;
  for (const job of jobs || []) {
    try {
      let subject = job.subject;
      let html: string;
      const p = job.payload;
      if (["alert", "welcome"].includes(job.kind)) {
        html = emailTemplate(subject, [p.text]);
      } else if (job.kind === "marketing") {
        const { data: subscriber } = await db()
          .from("newsletter_subscribers")
          .select("status")
          .eq("id", p.subscriber_id)
          .single();
        if (subscriber?.status !== "verified") {
          await db()
            .from("email_logs")
            .update({
              status: "failed",
              last_error: "Subscriber withdrew consent.",
            })
            .eq("id", job.id);
          continue;
        }
        html =
          emailTemplate(subject, [p.text]) +
          `<p><a href="${site()}/api/newsletter/unsubscribe?token=${p.token}">UNSUBSCRIBE</a></p>`;
      } else if (job.kind === "newsletter") {
        html = emailTemplate("CONFIRM YOUR SUBSCRIPTION", [
          `Please verify your email using this link: ${site()}/api/newsletter/verify?token=${p.token}`,
        ]);
      } else if (job.kind === "booking") {
        subject = subject || "YOUR GTE HAIR APPOINTMENT";
        html = emailTemplate(subject, [
          `Hello ${p.customer.name}`,
          `Reference: ${p.reference}`,
          p.service,
          `Length: ${p.options?.long ? "Lower back / bum" : "Shoulder / waist or standard"}`,
          `Appointment: ${new Date(p.starts_at).toLocaleString("en-IE", { timeZone: "Europe/Dublin", dateStyle: "full", timeStyle: "short" })} (Europe/Dublin)`,
          `Service total: ${eur(p.total_cents)}. Deposit: ${eur(p.deposit_cents)}. Balance: ${eur(p.total_cents - p.deposit_cents)}.`,
          p.message || "",
          ...(Array.isArray(p.policy?.content) && p.policy.content.length
            ? p.policy.content
            : policies
          ).map(([a, b]: string[]) => `${a}: ${b}`),
        ]);
      } else {
        html = emailTemplate(subject || "YOUR GTE HAIR ORDER", [
          `Hello ${p.customer.name}`,
          `Reference: ${p.reference}`,
          ...(p.items || []).map(
            (i: {
              name: string;
              quantity: number;
              unit_cents: number;
              variant?: Record<string, string | null>;
            }) =>
              `${i.name} ${Object.values(i.variant || {})
                .filter(Boolean)
                .join(
                  " / ",
                )} × ${i.quantity} · Unit ${eur(i.unit_cents)} · ${eur(i.unit_cents * i.quantity)}`,
          ),
          `Delivery: ${eur(p.delivery_cents || 0)}`,
          `Total: ${eur(p.total_cents)}`,
          `Fulfilment: ${p.fulfilment}`,
          p.address || "",
          p.message || "",
        ]);
      }
      const location = await paidClientLocation(job.kind, p.reference || "");
      if (location) html = html.replace("</h1>", `</h1><p>TEMPORARY COLLECTION / APPOINTMENT LOCATION: ${esc(location)}</p>`);
      const template = templates[job.kind];
      if (typeof template?.intro === "string")
        html = html.replace("</h1>", `</h1><p>${esc(template.intro)}</p>`);
      if (job.recipient !== "BUSINESS" && typeof template?.subject === "string")
        subject = template.subject;
      const response = await client.emails.send(
        {
          from: ["newsletter", "marketing", "welcome"].includes(job.kind)
            ? env().NEWSLETTER_FROM_EMAIL
            : job.kind === "booking"
              ? env().BOOKINGS_FROM_EMAIL
              : env().ORDERS_FROM_EMAIL,
          replyTo: env().REPLY_TO_EMAIL,
          to:
            env().EMAIL_TEST_MODE === "true"
              ? env().EMAIL_TEST_RECIPIENT
              : job.recipient === "BUSINESS"
                ? env().ADMIN_NOTIFICATION_EMAIL
                : job.recipient,
          subject:
            (subject || "GTE Hair") +
            (env().EMAIL_TEST_MODE === "true" ? " [TEST]" : ""),
          html,
          ...(job.kind === "marketing"
            ? {
                headers: {
                  "List-Unsubscribe": `<${site()}/api/newsletter/unsubscribe?token=${p.token}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
              }
            : {}),
        },
        { idempotencyKey: job.id },
      );
      if (response.error) throw new Error(response.error.message);
      await db()
        .from("email_logs")
        .update({
          status: "sent",
          provider_id: response.data?.id,
          sent_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", job.id);
      sent++;
    } catch {
      await db()
        .from("email_logs")
        .update({
          status: job.attempts >= 8 ? "failed" : "pending",
          next_attempt_at: new Date(
            Date.now() + Math.min(3600, 2 ** job.attempts * 60) * 1000,
          ).toISOString(),
          last_error: "Delivery failed; check email provider logs.",
        })
        .eq("id", job.id);
    }
  }
  return { sent, configured: true };
}
