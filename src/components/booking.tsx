"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { type Service, eur, serviceTotal } from "@/lib/catalogue";
import { Dialog } from "./dialog";
import { api, CustomerFields } from "./storefront";
export function Booking({
  service: s,
  connected,
  close,
  bookingPolicy,
  deposit,
}: {
  service: Service;
  bookingPolicy: import("@/lib/catalogue").BookingPolicy;
  deposit: number;
  connected: boolean;
  close: () => void;
}) {
  const [step, setStep] = useState(1),
    [long, setLong] = useState(false),
    [day, setDay] = useState(""),
    [slots, setSlots] = useState<{ starts_at: string; ends_at: string }[]>([]),
    [slot, setSlot] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [customer, setCustomer] = useState<Record<string, FormDataEntryValue>>({}),
    [key] = useState(() => crypto.randomUUID());
  useEffect(() => {
    if (!day || !connected) return;
    let cancelled = false;
    async function refreshSlots() {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await api(
          `availability?service=${encodeURIComponent(s.id)}&day=${day}`,
        );
        if (cancelled) return;
        setSlots(data.slots);
        setSlot((current) =>
          data.slots.some((v: { starts_at: string }) => v.starts_at === current)
            ? current
            : "",
        );
      } catch {
        /* The server revalidates the selected slot before checkout. */
      }
    }
    const timer = setInterval(() => void refreshSlots(), 15000);
    window.addEventListener("focus", refreshSlots);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", refreshSlots);
    };
  }, [day, connected, s.id]);
  const total = s.price_cents === null ? null : serviceTotal(s, long);
  return (
    <Dialog label="BOOK AN APPOINTMENT" onClose={close}>
      <div className="booking-summary">
        <span>{s.extensions ? "WITH EXTENSIONS" : "WITHOUT EXTENSIONS"}</span>
        <h2>{s.name.toUpperCase()}</h2>
        <p>{total === null ? "PRICE TO BE CONFIRMED" : eur(total)}</p>
      </div>
      <div className="step-label">
        {
          [
            "",
            "01 / YOUR STYLE",
            "02 / YOUR APPOINTMENT",
            "03 / YOUR DETAILS",
            "04 / POLICIES & DEPOSIT",
          ][step]
        }
      </div>
      {step === 1 && (
        <>
          <p>
            {s.price_cents === null
              ? "GTE Hair needs to confirm the price for this service before bookings open."
              : "Choose your length, then explore appointment times."}
          </p>
          {s.length_option && (
            <fieldset>
              <legend>LENGTH</legend>
              <label className="radio">
                <input
                  type="radio"
                  name="length"
                  checked={!long}
                  onChange={() => setLong(false)}
                />
                SHOULDER / WAIST · INCLUDED
              </label>
              <label className="radio">
                <input
                  type="radio"
                  name="length"
                  checked={long}
                  onChange={() => setLong(true)}
                />
                LOWER BACK / BUM · + {eur(s.length_surcharge_cents ?? 1000)}
              </label>
            </fieldset>
          )}
          {s.price_cents !== null && (
            <button className="primary wide" onClick={() => setStep(2)}>
              CHOOSE DATE & TIME
            </button>
          )}
        </>
      )}
      {step === 2 && (
        <>
          <label>
            APPOINTMENT DATE · DUBLIN TIME
            <input
              type="date"
              min={new Date().toLocaleDateString("en-CA", {
                timeZone: "Europe/Dublin",
              })}
              value={day}
              onChange={async (e) => {
                const d = e.target.value;
                setDay(d);
                setSlot("");
                setBusy(true);
                setError("");
                try {
                  const data = await api(
                    `availability?service=${encodeURIComponent(s.id)}&day=${d}`,
                  );
                  setSlots(data.slots);
                  setMessage(
                    data.message ||
                      (!data.slots.length
                        ? "NO APPOINTMENTS AVAILABLE ON THIS DATE."
                        : ""),
                  );
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {busy ? (
            <p role="status">LOADING APPOINTMENTS…</p>
          ) : (
            <div className="slot-grid">
              {slots.map((v) => (
                <button
                  key={v.starts_at}
                  className={slot === v.starts_at ? "selected" : ""}
                  onClick={() => setSlot(v.starts_at)}
                >
                  {new Date(v.starts_at).toLocaleTimeString("en-IE", {
                    timeZone: "Europe/Dublin",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZoneName: "short",
                  })}
                </button>
              ))}
            </div>
          )}
          {message && <p role="status">{message}</p>}
          {(!connected || !s.duration_minutes) && (
            <p className="notice">
              BOOKING TIMES WILL OPEN ONCE GTE HAIR HAS CONFIRMED SERVICE
              DURATIONS AND WORKING HOURS.
            </p>
          )}
          <button
            className="primary wide"
            disabled={!slot || busy}
            onClick={() => setStep(3)}
          >
            CONTINUE
          </button>
        </>
      )}
      {step === 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setCustomer(Object.fromEntries(new FormData(e.currentTarget)));
            setStep(4);
          }}
        >
          <CustomerFields />
          <label>
            APPOINTMENT NOTES · OPTIONAL
            <textarea name="notes" maxLength={1000} />
          </label>
          <button className="primary wide">READ POLICIES & CONTINUE</button>
        </form>
      )}
      {step === 4 && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const data = await api("checkout", {
                kind: "booking",
                key,
                service_id: s.id,
                long,
                start: slot,
                customer,
                policies: true,
                policy_version: bookingPolicy.version,
              });
              location.assign(data.url);
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          <div className="policy-list">
            {bookingPolicy.content.map(([a, b]) => (
              <div key={a}>
                <h3>{a}</h3>
                <p>{b}</p>
              </div>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" required />I HAVE READ AND ACCEPT THE{" "}
            <Link href="/policies/booking" target="_blank">
              BOOKING POLICIES
            </Link>
            .
          </label>
          <div className="totals">
            <p>
              <span>SERVICE TOTAL</span>
              <span>{eur(total!)}</span>
            </p>
            <p>
              <span>DEPOSIT TODAY</span>
              <span>{eur(deposit)}</span>
            </p>
            <p>
              <span>BALANCE ON THE DAY</span>
              <span>{eur(total! - deposit)}</span>
            </p>
          </div>
          <button className="primary wide" disabled={busy}>
            {busy ? "RESERVING…" : `PAY ${eur(deposit)} DEPOSIT`}
          </button>
          <p>Your appointment is confirmed only after verified payment.</p>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {step > 1 && (
        <button className="text-button" onClick={() => setStep(step - 1)}>
          BACK
        </button>
      )}
    </Dialog>
  );
}
