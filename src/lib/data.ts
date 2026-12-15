import "server-only";
import { db, configured } from "./server";
import {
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
  return {
    products: products as Product[],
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
