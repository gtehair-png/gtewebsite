import { createHash } from "node:crypto";
import { db } from "@/lib/server";
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{64}$/.test(token))
    return new Response("Invalid link", { status: 400 });
  return new Response(
    `<html><body><h1>GTE HAIR</h1><form method="POST"><input name="token" type="hidden" value="${token}"><button>UNSUBSCRIBE</button></form></body></html>`,
    { headers: { "Content-Type": "text/html", "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  const token = String(
    (await request.formData()).get("token") ||
      new URL(request.url).searchParams.get("token") ||
      "",
  );
  if (!/^[a-f0-9]{64}$/.test(token))
    return new Response("Invalid link", { status: 400 });
  const digest = createHash("sha256").update(token).digest("hex");
  const { data: link } = await db()
    .from("newsletter_tokens")
    .select("subscriber_id")
    .eq("hash", digest)
    .maybeSingle();
  const { data, error } = await db()
    .from("newsletter_subscribers")
    .update({ status: "unsubscribed" })
    .eq(link ? "id" : "unsubscribe_hash", link?.subscriber_id || digest)
    .select("id");
  if (error || !data?.length)
    return new Response("Invalid link", { status: 400 });
  await db().from("consent_records").insert({
    subject: data[0].id,
    purpose: "newsletter",
    version: "1",
    accepted: false,
  });
  return new Response("You have been unsubscribed from GTE Hair updates.");
}
