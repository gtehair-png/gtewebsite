import Link from "next/link";
import { notFound } from "next/navigation";
import { policies } from "@/lib/catalogue";
import { configured, db } from "@/lib/server";
const titles: Record<string, string> = {
  booking: "BOOKING POLICIES",
  privacy: "PRIVACY POLICY",
  delivery: "DELIVERY & RETURNS",
  terms: "TERMS & CONDITIONS",
  contact: "CONTACT GTE HAIR",
};
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return { title: titles[slug] || "Not found" };
}
export default async function Policy({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ subscribed?: string }>;
}) {
  const { slug } = await params;
  if (!titles[slug]) notFound();
  let content = "";
  let bookingContent = policies;
  if (configured()) {
    const { data } = await db()
      .from("business_settings")
      .select("value")
      .eq(
        "key",
        slug === "delivery"
          ? "returns"
          : slug === "booking"
            ? "policies"
            : slug,
      )
      .maybeSingle();
    if (
      slug === "booking" &&
      Array.isArray(data?.value?.content) &&
      data.value.content.length
    )
      bookingContent = data.value.content;
    if (data?.value?.approved && typeof data.value.content === "string")
      content = data.value.content;
  }
  const subscribed = (await searchParams).subscribed;
  return (
    <main id="main" className="content-page">
      <Link className="back-link" href="/">
        BACK TO GTE HAIR
      </Link>
      <h1>{titles[slug]}</h1>
      {subscribed && (
        <p role="status">
          YOUR EMAIL IS VERIFIED. YOU ARE SUBSCRIBED TO GTE HAIR UPDATES.
        </p>
      )}
      {slug === "booking" ? (
        bookingContent.map(([a, b]) => (
          <section key={a}>
            <h2>{a}</h2>
            <p>{b}</p>
          </section>
        ))
      ) : content ? (
        <div style={{ whiteSpace: "pre-wrap" }}>{content}</div>
      ) : slug === "contact" ? (
        <>
          <p>CONTACT GTE HAIR.</p>
          <a href="mailto:gtehair@gmail.com">GTEHAIR@GMAIL.COM</a>
          <p />
          <a
            href="https://www.instagram.com/gte_hair/"
            target="_blank"
            rel="noreferrer"
          >
            @GTE_HAIR
          </a>
          <p className="notice">
            The business email, trading identity and appointment address will be
            published after confirmation by GTE Hair.
          </p>
        </>
      ) : slug === "privacy" ? (
        <>
          <p>
            This website uses essential storage for your bag, cookie preferences
            and sign-in. Optional analytics and marketing tracking remain off
            until consent. No optional trackers are currently installed.
          </p>
          <p>
            Orders and appointments require your contact details and, for
            delivery, your address. Stripe processes payment details; this
            website does not store raw card information. Transactional emails
            are separate from newsletter consent.
          </p>
          <p>
            Newsletter subscriptions require explicit consent and email
            verification. You can unsubscribe through the link in a marketing
            email. Use the contact page to request access, correction or
            deletion of your data.
          </p>
          <p className="notice">
            DRAFT FOR BUSINESS APPROVAL: GTE Hair must confirm the data
            controller, contact address, lawful bases, processors, international
            transfers, rights procedures and retention periods before launch.
          </p>
        </>
      ) : (
        <p className="notice">
          DRAFT FOR BUSINESS APPROVAL:{" "}
          {slug === "delivery"
            ? "Delivery regions, rates, collection arrangements, dispatch times and returns procedures"
            : "Trading identity, consumer terms, cancellation and rescheduling terms"}{" "}
          must be supplied and approved by GTE Hair before orders and bookings
          open. No unapproved cancellation fees or non-refundable deposit terms
          apply through this preview.
        </p>
      )}
    </main>
  );
}
