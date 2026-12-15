import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const root = process.env.NEXT_PUBLIC_SITE_URL || "https://gtehair.co.uk";
  return [
    "",
    "/hair",
    "/appointments",
    "/hair/premium-x-pression",
    "/policies/booking",
    "/policies/contact",
    "/policies/privacy",
    "/policies/delivery",
    "/policies/terms",
  ].map((p) => ({ url: root + p }));
}
