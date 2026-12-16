import Link from "next/link";
import { db, stripe } from "@/lib/server";
import { paidClientLocation } from "@/lib/paid-location";
import { eur } from "@/lib/catalogue";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Payment status",
  robots: { index: false, follow: false },
};
export default async function Confirmation({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  let reference = "",
    confirmed = false,
    total = 0,
    location: string | null = null,
    remaining: number | null = null;
  try {
    if (session_id?.startsWith("cs_")) {
      const session = await stripe().checkout.sessions.retrieve(session_id);
      const kind = session.metadata?.kind,
        id = session.metadata?.record_id;
      if (session.payment_status === "paid" && id) {
        if (kind === "order") {
          const { data } = await db()
            .from("orders")
            .select("reference,status,total_cents")
            .eq("id", id)
            .eq("stripe_session", session.id)
            .single();
          if (
            data &&
            ["paid", "dispatched", "completed"].includes(data.status)
          ) {
            reference = data.reference;
            total = data.total_cents;
            confirmed = true;
          }
        } else {
          const { data } = await db()
            .from("appointment_reservations")
            .select("id,status,deposit_cents,total_cents")
            .eq("id", id)
            .eq("stripe_session", session.id)
            .single();
          if (data?.status === "confirmed") {
            const { data: a } = await db()
              .from("appointments")
              .select("reference")
              .eq("reservation_id", id)
              .single();
            reference = a?.reference || "";
            total = data.deposit_cents;
            remaining = data.total_cents - data.deposit_cents;
            confirmed = !!reference;
          }
        }
        if (confirmed) location = await paidClientLocation(kind || "", reference);
      }
    }
  } catch {}
  return (
    <main id="main" className="content-page">
      <h1>
        {confirmed ? "THANK YOU. YOU’RE CONFIRMED." : "CHECKING YOUR PAYMENT"}
      </h1>
      {confirmed ? (
        <>
          <p>CONFIRMATION & RECEIPT</p>
          <p className="success-reference">{reference}</p>
          <p>PAID: {eur(total)}</p>
          {remaining !== null && <p>BALANCE DUE ON THE DAY: {eur(remaining)}</p>}
          {location && <section aria-label="Your collection or appointment location"><h2>YOUR TEMPORARY LOCATION</h2><p>{location}</p><p>Collect your products or attend your appointment here.</p></section>}
          <p>
            We will email your confirmation and full details. Your reference is
            shown only once payment has been verified.
          </p>
        </>
      ) : (
        <>
          <p>
            Your booking or order has not yet been confirmed. Payment may still
            be processing. Refresh this page shortly; do not make a second
            payment.
          </p>
          <a
            href={
              session_id
                ? `/confirmation?session_id=${encodeURIComponent(session_id)}`
                : "/"
            }
          >
            CHECK AGAIN
          </a>
        </>
      )}
      <p>
        <Link href="/">BACK TO GTE HAIR</Link>
      </p>
    </main>
  );
}
