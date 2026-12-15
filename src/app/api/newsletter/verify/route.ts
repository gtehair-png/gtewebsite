import { createHash } from "node:crypto";
import { site, rpc } from "@/lib/server";
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!/^[a-f0-9]{64}$/.test(token))
    return new Response("Invalid verification link", { status: 400 });
  const verified = await rpc<boolean>("verify_subscriber", {
    p_hash: createHash("sha256").update(token).digest("hex"),
  });
  if (!verified)
    return new Response("This link has expired or has already been used.", {
      status: 400,
    });
  const { deliverEmails } = await import("@/lib/email");
  await deliverEmails();
  return Response.redirect(`${site()}/policies/privacy?subscribed=1`, 303);
}
