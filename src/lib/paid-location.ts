import "server-only";
import { db } from "./server";

// The location is private business data. Never include it in catalogue responses.
export async function paidClientLocation(kind: string, reference: string) {
  if (!reference || !["booking", "order"].includes(kind)) return null;
  const database = db();
  if (kind === "order") {
    const { data: order } = await database.from("orders")
      .select("id,status,fulfilment").eq("reference", reference).maybeSingle();
    if (!order || order.fulfilment !== "collection" ||
      !["paid", "dispatched", "completed"].includes(order.status)) return null;
    const { data: payment } = await database.from("payments").select("id")
      .eq("order_id", order.id).eq("status", "paid").maybeSingle();
    if (!payment) return null;
  } else {
    const { data: appointment } = await database.from("appointments")
      .select("reservation_id,status").eq("reference", reference).maybeSingle();
    if (!appointment || !["confirmed", "completed"].includes(appointment.status)) return null;
    const { data: payment } = await database.from("payments").select("id")
      .eq("reservation_id", appointment.reservation_id).eq("status", "paid").maybeSingle();
    if (!payment) return null;
  }
  const { data: location } = await database.from("business_settings").select("value")
    .eq("key", "paid_client_location").maybeSingle();
  return typeof location?.value?.address === "string" ? location.value.address as string : null;
}
