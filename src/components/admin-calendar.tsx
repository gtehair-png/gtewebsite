"use client";
import { useEffect, useState } from "react";
import { api } from "./storefront";
type Job = {
  appointment_id: string;
  revision: number;
  synced_revision: number;
  synced_at: string | null;
  last_error: string | null;
};
type Status = {
  configured: boolean;
  connected: boolean;
  migrationRequired: boolean;
  jobs: Job[];
};
export function GoogleCalendarPanel() {
  const [status, setStatus] = useState<Status | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    try {
      setStatus(await api("admin/google/status"));
    } catch {
      setMessage(
        "Calendar status is unavailable. Check administrator access and server configuration.",
      );
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function action(kind: string) {
    setBusy(true);
    setMessage("");
    try {
      const r = await api(`admin/google/${kind}`, {});
      setMessage(
        r.message || `Synced: ${r.synced}. Pending retries: ${r.failed}.`,
      );
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const pending =
    status?.jobs.filter((j) => j.revision > j.synced_revision) || [];
  return (
    <section className="admin-panel" aria-label="Google Calendar connection">
      <h2>GOOGLE CALENDAR</h2>
      <p>
        {status?.connected
          ? "CONNECTED · PRIMARY GOOGLE CALENDAR"
          : "CONNECT YOUR BUSINESS GOOGLE CALENDAR"}
      </p>
      <p>
        Confirmed bookings appear as private events in Dublin time. Reschedules
        update the same event; cancellations remove it. Manage appointments here
        so the website stays consistent.
      </p>
      <p>
        Only the service, booking reference and appointment times are shared.
        Your Google Calendar edits and personal events do not change website
        availability.
      </p>
      {status?.migrationRequired && (
        <p role="alert">
          Apply the Calendar database migration before connecting.
        </p>
      )}
      {status && !status.configured && (
        <p>
          Server setup required: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and
          CALENDAR_TOKEN_ENCRYPTION_KEY.
        </p>
      )}
      {status?.configured && !status.migrationRequired && (
        <form action="/api/admin/google/connect" method="get">
          <button className="primary" type="submit">
            {status.connected
              ? "RECONNECT GOOGLE CALENDAR"
              : "CONNECT GOOGLE CALENDAR"}
          </button>
        </form>
      )}
      {status?.connected && (
        <div className="admin-actions">
          <button disabled={busy} onClick={() => action("sync")}>
            SYNC NOW / RETRY
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Stop future Calendar sync? Existing events will remain.",
                )
              )
                void action("disconnect");
            }}
          >
            DISCONNECT
          </button>
        </div>
      )}
      {status?.connected && <p>{pending.length} APPOINTMENTS PENDING SYNC</p>}
      {pending.some((j) => j.last_error) && (
        <p role="alert">
          Some events need a retry. Appointments remain safely saved in
          Supabase.
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
