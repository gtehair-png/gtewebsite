import Link from "next/link";
export const metadata = {
  title: "Checkout cancelled",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <main id="main" className="content-page">
      <h1>CHECKOUT CANCELLED</h1>
      <p>
        Your bag has been preserved. No order or appointment is confirmed
        without verified payment. A temporary reservation is released when the
        payment session expires.
      </p>
      <Link href="/hair">RETURN TO HAIR</Link>
      <p>
        <Link href="/appointments">RETURN TO APPOINTMENTS</Link>
      </p>
    </main>
  );
}
