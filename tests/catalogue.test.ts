import { describe, it, expect } from "vitest";
import {
  initialServices,
  initialProducts,
  serviceTotal,
} from "../src/lib/catalogue";
import { checkout } from "../src/lib/validation";
describe("owner-confirmed catalogue", () => {
  it("keeps missing prices and all durations unconfigured", () => {
    expect(initialServices.filter((s) => s.price_cents === null)).toHaveLength(
      5,
    );
    expect(initialServices.every((s) => s.duration_minutes === null)).toBe(
      true,
    );
  });
  it("does not invent product variants or stock", () => {
    expect(initialProducts).toHaveLength(1);
    expect(initialProducts[0].variants).toEqual([]);
    expect(initialProducts[0].price_cents).toBe(3700);
    expect(initialProducts[0].sale_price_cents).toBe(3000);
  });
  it("applies length surcharge only where applicable", () => {
    const s = initialServices.find(
      (s) => s.id === "with-braids-medium-braids",
    )!;
    expect(serviceTotal(s, true)).toBe(7500);
    expect(serviceTotal(s, false)).toBe(6500);
    const short = initialServices.find(
      (s) => s.id === "without-braids-medium-braids",
    )!;
    expect(serviceTotal(short, true)).toBe(3500);
  });
  it("rejects unconfirmed prices", () => {
    expect(() =>
      serviceTotal(
        initialServices.find((s) => s.price_cents === null)!,
        true,
      ),
    ).toThrow();
  });
});
describe("checkout validation", () => {
  const customer = {
    name: "Test Customer",
    email: "TEST@example.com",
    phone: "0123456789",
  };
  it("rejects negative quantities and missing policy consent", () => {
    expect(
      checkout.safeParse({
        kind: "order",
        key: crypto.randomUUID(),
        customer,
        fulfilment: "collection",
        items: [{ variant_id: crypto.randomUUID(), quantity: -1 }],
      }).success,
    ).toBe(false);
    expect(
      checkout.safeParse({
        kind: "booking",
        key: crypto.randomUUID(),
        customer,
        service_id: "a",
        long: false,
        start: "2027-01-01T10:00:00Z",
        policies: false,
      }).success,
    ).toBe(false);
  });
  it("normalises email and strips client-supplied prices", () => {
    const v = checkout.parse({
      kind: "order",
      key: crypto.randomUUID(),
      customer,
      fulfilment: "collection",
      items: [{ variant_id: crypto.randomUUID(), quantity: 1, price: 1 }],
      total_cents: 1,
    });
    expect(v.customer.email).toBe("test@example.com");
    expect(v).not.toHaveProperty("total_cents");
  });
});
