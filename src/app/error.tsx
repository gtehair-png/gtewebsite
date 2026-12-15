"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="content-page">
      <h1>PLEASE TRY AGAIN</h1>
      <p>
        The service is temporarily unavailable. Your payment is never confirmed
        by this page.
      </p>
      <button onClick={reset}>TRY AGAIN</button>
    </main>
  );
}
