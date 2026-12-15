import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = {
  icons: { icon: "/gte-hair-comb-logo.png", apple: "/gte-hair-comb-logo.png" },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://gtehair.co.uk",
  ),
  title: {
    default: "GTE HAIR · Hair & appointments",
    template: "%s · GTE HAIR",
  },
  description:
    "Hair, styled your way. Shop PREMIUM X-PRESSION and explore the GTE Hair appointment catalogue.",
  openGraph: { images: ["/gte-hair-comb-logo.png"] },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          SKIP TO CONTENT
        </a>
        <header className="brand-banner">
          <Link href="/" aria-label="GTE Hair home">
            <img
              src="/gte-hair-comb-logo.png"
              alt="GTE Hair — original fingerprint and comb logo"
              width="1254"
              height="1254"
              fetchPriority="high"
            />
          </Link>
        </header>
        {children}
        <footer className="site-footer">
          <span>GTE HAIR</span>
          <a
            href="https://www.instagram.com/gte_hair/"
            target="_blank"
            rel="noreferrer"
          >
            @GTE_HAIR
          </a>
          <Link href="/policies/booking">BOOKING POLICIES</Link>
          <Link href="/policies/delivery">DELIVERY & RETURNS</Link>
          <Link href="/policies/privacy">PRIVACY</Link>
          <Link href="/policies/terms">TERMS</Link>
          <Link href="/?cookies=1">COOKIE PREFERENCES</Link>
          <Link href="/admin">ADMIN</Link>
        </footer>
      </body>
    </html>
  );
}
