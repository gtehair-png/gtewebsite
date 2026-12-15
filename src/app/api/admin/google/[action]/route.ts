import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { CodeChallengeMethod } from "google-auth-library";
import { requireAdmin, db, rpc, site, sameOrigin } from "@/lib/server";
import {
  calendarConfigured,
  googleClient,
  calendarScope,
  syncCalendar,
  safeSyncCalendar,
} from "@/lib/google-calendar";
import { encryptToken, decryptToken } from "@/lib/calendar-crypto";
export const runtime = "nodejs";
const cookieName = "gte-google-calendar-state";
const headers = { "Cache-Control": "no-store" };
export async function GET(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  let callback = false;
  try {
    const admin = await requireAdmin();
    const { action } = await context.params;
    if (action === "status") {
      const { data: connection, error } = await db()
        .from("calendar_connections")
        .select("connected_at")
        .eq("id", true)
        .maybeSingle();
      const { data: jobs } = await db()
        .from("calendar_sync_jobs")
        .select("appointment_id,revision,synced_revision,synced_at,last_error");
      return NextResponse.json(
        {
          configured: calendarConfigured(),
          connected: Boolean(connection),
          connectedAt: connection?.connected_at,
          migrationRequired: Boolean(error),
          jobs: jobs || [],
        },
        { headers },
      );
    }
    const client = googleClient();
    const jar = await cookies();
    if (action === "connect") {
      const state = randomBytes(32).toString("hex");
      const codes = await client.generateCodeVerifierAsync();
      jar.set(
        cookieName,
        encryptToken(
          JSON.stringify({
            state,
            verifier: codes.codeVerifier,
            admin: admin.id,
            expires: Date.now() + 600000,
          }),
        ),
        {
          httpOnly: true,
          secure: new URL(site()).protocol === "https:",
          sameSite: "lax",
          path: "/api/admin/google",
          maxAge: 600,
        },
      );
      return NextResponse.redirect(
        client.generateAuthUrl({
          scope: [calendarScope],
          access_type: "offline",
          prompt: "consent",
          state,
          code_challenge: codes.codeChallenge,
          code_challenge_method: CodeChallengeMethod.S256,
        }),
      );
    }
    if (action === "callback") {
      callback = true;
      const saved = jar.get(cookieName)?.value;
      jar.delete(cookieName);
      if (!saved) throw new Error("Connection expired.");
      const session = JSON.parse(decryptToken(saved));
      const url = new URL(request.url),
        state = url.searchParams.get("state") || "";
      if (
        session.admin !== admin.id ||
        session.expires < Date.now() ||
        state.length !== session.state.length ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(session.state)) ||
        url.searchParams.has("error")
      )
        throw new Error("Connection was not authorised.");
      const code = url.searchParams.get("code");
      if (!code) throw new Error("Missing authorisation.");
      const { tokens } = await client.getToken({
        code,
        codeVerifier: session.verifier,
      });
      if (
        !tokens.refresh_token ||
        !tokens.scope?.split(" ").includes(calendarScope)
      )
        throw new Error("Calendar access was not granted.");
      const { error } = await db()
        .from("calendar_connections")
        .upsert({
          id: true,
          refresh_token: encryptToken(tokens.refresh_token),
          connected_by: admin.id,
          connected_at: new Date().toISOString(),
        });
      if (error) throw new Error("Unable to save connection.");
      await rpc("requeue_calendar_jobs");
      after(async () => { await safeSyncCalendar(); });
      return NextResponse.redirect(`${site()}/admin/calendar?google=connected`);
    }
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  } catch {
    if (callback)
      return NextResponse.redirect(`${site()}/admin/calendar?google=failed`);
    return NextResponse.json(
      {
        error:
          "Sign in as an administrator and configure Google Calendar in server settings.",
      },
      { status: 400, headers },
    );
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  try {
    sameOrigin(request);
    await requireAdmin();
    const { action } = await context.params;
    if (action === "sync")
      return NextResponse.json(await syncCalendar(), { headers });
    if (action === "disconnect") {
      const { error } = await db()
        .from("calendar_connections")
        .delete()
        .eq("id", true);
      if (error) throw error;
      return NextResponse.json(
        {
          ok: true,
          message:
            "Automatic sync disconnected. Existing Google events remain; revoke access in your Google account to withdraw the grant.",
        },
        { headers },
      );
    }
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  } catch {
    return NextResponse.json(
      {
        error:
          "Calendar action failed. Check administrator access and server configuration.",
      },
      { status: 400, headers },
    );
  }
}
