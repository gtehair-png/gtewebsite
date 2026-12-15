import { notFound } from "next/navigation";
import { Admin } from "@/components/admin";
export const metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};
const pages: Record<string, string> = {
  login: "appointments",
  appointments: "appointments",
  calendar: "calendar",
  services: "services",
  products: "products",
  inventory: "product_variants",
  orders: "orders",
  customers: "customers",
  subscribers: "newsletter_subscribers",
  emails: "email_logs",
  settings: "business_settings",
};
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!pages[section]) notFound();
  return (
    <main id="main" className="content-page" style={{ maxWidth: 1300 }}>
      <Admin initialTab={pages[section]} />
    </main>
  );
}
