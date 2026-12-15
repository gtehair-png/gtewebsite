import { Resend } from "resend";
import { rpc } from "@/lib/server";
export async function POST(request: Request) {
  let event;
  const id = request.headers.get("svix-id");
  try {
    if (!process.env.RESEND_WEBHOOK_SECRET || !id) throw new Error();
    event = new Resend(process.env.RESEND_API_KEY).webhooks.verify({
      payload: await request.text(),
      headers: {
        id,
        timestamp: request.headers.get("svix-timestamp") || "",
        signature: request.headers.get("svix-signature") || "",
      },
      webhookSecret: process.env.RESEND_WEBHOOK_SECRET,
    });
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    if ("email_id" in event.data)
      await rpc("record_email_delivery", {
        p_event: id,
        p_type: event.type,
        p_provider: event.data.email_id,
        p_when: event.created_at,
      });
    return Response.json({ received: true });
  } catch {
    return new Response("Processing failed", { status: 500 });
  }
}
