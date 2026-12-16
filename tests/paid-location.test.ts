import { beforeEach, describe, expect, it, vi } from "vitest";
const { rows, tables } = vi.hoisted(() => ({ rows: [] as unknown[], tables: [] as string[] }));
vi.mock("@/lib/server", () => ({ db: () => ({ from: (table: string) => {
  tables.push(table);
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: rows.shift() }) };
  return query;
} }) }));
import { paidClientLocation } from "../src/lib/paid-location";
beforeEach(() => { rows.length = 0; tables.length = 0; });
describe("private client location", () => {
  it("does not read private settings for an unpaid order", async () => {
    rows.push({ id: "order", status: "pending", fulfilment: "collection" });
    expect(await paidClientLocation("order", "ref")).toBeNull();
    expect(tables).not.toContain("business_settings");
  });
  it("does not disclose pickup location for a delivery order", async () => {
    rows.push({ id: "order", status: "paid", fulfilment: "delivery" });
    expect(await paidClientLocation("order", "ref")).toBeNull();
  });
  it("requires a paid payment record as well as a confirmed appointment", async () => {
    rows.push({ reservation_id: "reservation", status: "confirmed" }, null);
    expect(await paidClientLocation("booking", "ref")).toBeNull();
    expect(tables).not.toContain("business_settings");
  });
  it("releases the location after verified collection payment", async () => {
    rows.push({ id: "order", status: "paid", fulfilment: "collection" }, { id: "payment" }, { value: { address: "Private test location" } });
    expect(await paidClientLocation("order", "ref")).toBe("Private test location");
  });
  it("does not release location for cancelled appointments", async () => {
    rows.push({ reservation_id: "reservation", status: "cancelled" });
    expect(await paidClientLocation("booking", "ref")).toBeNull();
  });
});
