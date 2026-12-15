import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="content-page">
      <h1>PAGE NOT FOUND</h1>
      <p>We couldn’t find this page.</p>
      <Link href="/hair">BACK TO GTE HAIR</Link>
    </main>
  );
}
