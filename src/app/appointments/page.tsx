import { catalogue } from "@/lib/data";
import { Storefront } from "@/components/storefront";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Appointments",
  alternates: { canonical: "/appointments" },
};
export default async function Page() {
  return <Storefront {...await catalogue()} initialTab="appointments" />;
}
