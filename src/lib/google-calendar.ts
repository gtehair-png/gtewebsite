import "server-only";
import { OAuth2Client } from "google-auth-library";
import { db, rpc, site } from "./server";
import { decryptToken } from "./calendar-crypto";
export const calendarScope =
  "https://www.googleapis.com/auth/calendar.events.owned";
export function calendarConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    /^[a-f0-9]{64}$/i.test(process.env.CALENDAR_TOKEN_ENCRYPTION_KEY || ""),
  );
}
export function googleClient() {
  if (!calendarConfigured())
    throw new Error(
      "Google Calendar needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and CALENDAR_TOKEN_ENCRYPTION_KEY in secure server settings.",
    );
  return new OAuth2Client({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: `${site()}/api/admin/google/callback`,
    transporterOptions: { timeout: 15000, retry: false },
  });
}
export type CalendarAppointment = {
  id: string;
  reference: string;
  status: string;
  reservation: { starts_at: string; ends_at: string; service_id: string; service?: {name:string} };
};
export const eventId = (id: string) =>
  `gte${id.replaceAll("-", "").toLowerCase()}`;
export function calendarEvent(a: CalendarAppointment) {
  // Deliberately keep contact details, hair notes and payment information out of Google.
  return {
    summary: `GTE Hair · ${a.reservation.service?.name || a.reservation.service_id}`,
    description: `Booking reference: ${a.reference}. Manage this appointment in GTE Hair administration.`,
    start: { dateTime: a.reservation.starts_at, timeZone: "Europe/Dublin" },
    end: { dateTime: a.reservation.ends_at, timeZone: "Europe/Dublin" },
    visibility: "private",
    extendedProperties: { private: { gteAppointmentId: a.id } },
  };
}
export async function writeCalendarEvent(
  accessToken: string,
  a: CalendarAppointment,
) {
  const base =
    "https://www.googleapis.com/calendar/v3/calendars/primary/events";
  const id = eventId(a.id);
  const call = (url: string, method: string, body?: unknown) =>
    fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  if (a.status === "cancelled") {
    const response = await call(`${base}/${id}?sendUpdates=none`, "DELETE");
    if (!response.ok && ![404, 410].includes(response.status))
      throw new Error(`Google Calendar returned ${response.status}.`);
    return;
  }
  const event = calendarEvent(a);
  let response = await call(`${base}/${id}?sendUpdates=none`, "PUT", event);
  if (response.status === 404) {
    response = await call(`${base}?sendUpdates=none`, "POST", { ...event, id });
    if (response.status === 409)
      response = await call(`${base}/${id}?sendUpdates=none`, "PUT", event);
  }
  if (!response.ok)
    throw new Error(`Google Calendar returned ${response.status}.`);
}
export async function syncCalendar() {
  if (!calendarConfigured()) return { configured: false, synced: 0, failed: 0 };
  const { data: connection, error } = await db()
    .from("calendar_connections")
    .select("refresh_token")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error("Calendar database migration is required.");
  if (!connection)
    return { configured: true, connected: false, synced: 0, failed: 0 };
  const client = googleClient();
  client.setCredentials({
    refresh_token: decryptToken(connection.refresh_token),
  });
  const jobs = await rpc<
    { appointment_id: string; revision: number; lease_token: string }[]
  >("claim_calendar_jobs");
  let synced = 0,
    failed = 0;
  for (const job of jobs) {
    let failure: string | null = null;
    try {
      const token = await client.getAccessToken();
      if (!token.token) throw new Error("Reconnect Google Calendar.");
      const { data, error } = await db()
        .from("appointments")
        .select(
          "id,reference,status,reservation:appointment_reservations!inner(starts_at,ends_at,service_id,service:services(name))",
        )
        .eq("id", job.appointment_id)
        .single();
      if (error || !data) throw new Error("Appointment unavailable.");
      await writeCalendarEvent(
        token.token,
        data as unknown as CalendarAppointment,
      );
      synced++;
    } catch {
      // Never persist provider response bodies, credentials or customer information.
      failure =
        "Sync failed. Check Google access and retry; reconnect if access was revoked.";
      failed++;
    }
    await rpc("finish_calendar_job", {
      p_id: job.appointment_id,
      p_token: job.lease_token,
      p_revision: job.revision,
      p_error: failure,
    });
  }
  return { configured: true, connected: true, synced, failed };
}
export async function safeSyncCalendar() {
  try {
    return await syncCalendar();
  } catch {
    return {
      synced: 0,
      failed: 1,
      message: "Calendar sync is pending. The booking remains saved.",
    };
  }
}
