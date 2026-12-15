import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { encryptToken, decryptToken } from "../src/lib/calendar-crypto";
import {
  calendarEvent,
  eventId,
  writeCalendarEvent,
  type CalendarAppointment,
} from "../src/lib/google-calendar";
const appointment: CalendarAppointment = {
  id: "11111111-1111-4111-8111-111111111111",
  reference: "BOOK-TEST",
  status: "confirmed",
  reservation: {
    starts_at: "2027-03-28T09:00:00Z",
    ends_at: "2027-03-28T10:00:00Z",
    service_id: "medium-braids",
  },
};
beforeEach(() => {
  process.env.CALENDAR_TOKEN_ENCRYPTION_KEY = "ab".repeat(32);
});
afterEach(() => vi.unstubAllGlobals());
describe("Calendar privacy and idempotency", () => {
  it("encrypts tokens with random authenticated encryption and rejects tampering", () => {
    const a = encryptToken("test-refresh-token"),
      b = encryptToken("test-refresh-token");
    expect(a).not.toEqual(b);
    expect(a).not.toContain("test-refresh-token");
    expect(decryptToken(a)).toBe("test-refresh-token");
    const bytes = Buffer.from(a, "base64url");
    bytes[30] ^= 1;
    expect(() => decryptToken(bytes.toString("base64url"))).toThrow();
  });
  it("uses stable legal event IDs and Dublin timezone without customer details", () => {
    expect(eventId(appointment.id)).toMatch(/^[a-v0-9]+$/);
    expect(calendarEvent(appointment)).toMatchObject({
      visibility: "private",
      start: { timeZone: "Europe/Dublin" },
    });
    expect(JSON.stringify(calendarEvent(appointment))).not.toMatch(
      /customer|phone|deposit|notes/,
    );
  });
  it("creates a missing event with a deterministic ID, then retries conflicts as updates", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response("", { status: 409 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await writeCalendarEvent("test-access", appointment);
    expect(fetcher.mock.calls.map((c) => c[1].method)).toEqual([
      "PUT",
      "POST",
      "PUT",
    ]);
    expect(JSON.parse(fetcher.mock.calls[1][1].body).id).toBe(
      eventId(appointment.id),
    );
  });
  it("updates rescheduled events using the same ID", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await writeCalendarEvent("test-access", appointment);
    await writeCalendarEvent("test-access", {
      ...appointment,
      reservation: {
        ...appointment.reservation,
        starts_at: "2027-03-29T09:00:00Z",
      },
    });
    expect(fetcher.mock.calls[0][0]).toBe(fetcher.mock.calls[1][0]);
  });
  it("cancels idempotently and retries transient failures", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 410 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    await writeCalendarEvent("test-access", {
      ...appointment,
      status: "cancelled",
    });
    expect(fetcher.mock.calls[0][1].method).toBe("DELETE");
    await expect(
      writeCalendarEvent("test-access", appointment),
    ).rejects.toThrow("503");
  });
});
