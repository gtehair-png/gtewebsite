import "server-only";
import { db, configured } from "./server";
import {
  policies,
  initialProducts,
  initialServices,
  type Product,
  type Service,
} from "./catalogue";
export async function catalogue() {
  if (!configured())
    return {
      products: initialProducts,
      services: initialServices,
      connected: false,
      bookingPolicy: { version: "1", content: policies, approved: false },
      deposit: 500,
      fulfilment: {
        collection_enabled: false,
        delivery_enabled: false,
        delivery_cents: null,
      },
    };
  const [{ data: products, error: p }, { data: services, error: s }] =
    await Promise.all([
      db()
        .from("products")
        .select("*,variants:product_variants(*)")
        .eq("active", true)
        .order("created_at"),
      db()
        .from("services")
        .select("*,options:service_options(*)")
        .eq("active", true)
        .order("sort_order"),
    ]);
  if (p || s) throw new Error("The catalogue is temporarily unavailable.");
  const { data: settings } = await db()
    .from("business_settings")
    .select("key,value")
    .in("key", ["policies", "booking", "fulfilment"]);
  const policy = settings?.find((s) => s.key === "policies")?.value;
  const booking = settings?.find((s) => s.key === "booking")?.value;
  const fulfilment = settings?.find((s) => s.key === "fulfilment")?.value;
  return {
    bookingPolicy: {
      version: policy?.version || "1",
      content:
        Array.isArray(policy?.content) && policy.content.length
          ? policy.content
          : policies,
      approved: policy?.approved === true,
    },
    deposit: booking?.deposit_cents ?? 500,
    fulfilment: {
      collection_enabled: fulfilment?.collection_enabled === true,
      delivery_enabled: fulfilment?.delivery_enabled === true,
      delivery_cents: fulfilment?.delivery_cents ?? null,
    },
    products: (products || []).map(p => ({...p, variants: (p.variants || []).filter((v: {active:boolean}) => v.active)})) as Product[],
    services: (services || []).map((s) => ({
      ...s,
      length_surcharge_cents:
        s.options?.find(
          (o: { name: string; active: boolean }) =>
            o.name === "long_length" && o.active,
        )?.surcharge_cents ?? 0,
    })) as Service[],
    connected: true,
  };
}
