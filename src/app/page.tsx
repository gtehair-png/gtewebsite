import { catalogue } from "@/lib/data";
import { Storefront } from "@/components/storefront";
export const dynamic = "force-dynamic";
export default async function Page() {
  const data = await catalogue();
  const json = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: data.products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        ...(p.image_url ? { image: p.image_url } : {}),
        ...(p.variants.some((v) => v.active && v.stock > 0)
          ? {
              offers: {
                "@type": "Offer",
                priceCurrency: "EUR",
                price: ((p.sale_price_cents ?? p.price_cents) / 100).toFixed(2),
                availability: "https://schema.org/InStock",
              },
            }
          : {}),
      },
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(json).replaceAll("<", "\\u003c"),
        }}
      />
      <Storefront {...data} />
    </>
  );
}
