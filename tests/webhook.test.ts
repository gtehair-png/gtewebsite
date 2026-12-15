import { describe, it, expect, vi, beforeEach } from "vitest";
import Stripe from "stripe";
const stripe = new Stripe("sk_test_not_a_real_key");
const rpc = vi.fn().mockResolvedValue(true);
vi.mock("@/lib/server", () => ({
  stripe: () => stripe,
  rpc: (...args: unknown[]) => rpc(...args),
  db: () => ({}),
}));
vi.mock("@/lib/email", () => ({
  deliverEmails: vi.fn().mockResolvedValue({ sent: 0 }),
}));
vi.mock("next/server", async (original) => ({
  ...await original<typeof import("next/server")>(),
  after: vi.fn(),
}));
const secret = "whsec_local_test_only";
beforeEach(() => {
  process.env.STRIPE_WEBHOOK_SECRET = secret;
  rpc.mockClear();
});
async function send(event: Record<string, unknown>, valid = true) {
  const { POST } = await import("../src/app/api/stripe/webhook/route");
  const body = JSON.stringify(event);
  return POST(
    new Request("http://localhost/api/stripe/webhook", {
      method: "POST",
      headers: {
        "stripe-signature": valid
          ? stripe.webhooks.generateTestHeaderString({ payload: body, secret })
          : "t=1,v1=invalid",
      },
      body,
    }),
  );
}
describe("authoritative Stripe webhook boundary", () => {
  it("rejects forged signatures before touching records", async () => {
    expect(
      (await send({ type: "checkout.session.completed" }, false)).status,
    ).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("never fulfills unpaid checkout sessions", async () => {
    expect(
      (
        await send({
          id: "evt_1",
          type: "checkout.session.completed",
          data: { object: { payment_status: "unpaid" } },
        })
      ).status,
    ).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("passes verified amount and session to atomic fulfillment", async () => {
    expect(
      (
        await send({
          id: "evt_2",
          type: "checkout.session.completed",
          data: {
            object: {
              id: "cs_test_1",
              payment_status: "paid",
              currency: "eur",
              amount_total: 500,
              payment_intent: "pi_test_1",
              metadata: {
                kind: "booking",
                record_id: "11111111-1111-4111-8111-111111111111",
              },
            },
          },
        })
      ).status,
    ).toBe(200);
    expect(rpc).toHaveBeenCalledWith(
      "settle_checkout",
      expect.objectContaining({
        p_amount: 500,
        p_session: "cs_test_1",
        p_kind: "booking",
      }),
    );
  });
  it("rejects paid sessions with wrong currency", async () => {
    expect(
      (
        await send({
          id: "evt_3",
          type: "checkout.session.completed",
          data: {
            object: {
              payment_status: "paid",
              currency: "usd",
              metadata: { kind: "order", record_id: "id" },
            },
          },
        })
      ).status,
    ).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("releases abandoned reservations only from signed events", async () => {
    expect(
      (
        await send({
          id: "evt_4",
          type: "checkout.session.expired",
          data: { object: { metadata: { kind: "booking", record_id: "id" } } },
        })
      ).status,
    ).toBe(200);
    expect(rpc).toHaveBeenCalledWith("expire_checkout", {
      p_kind: "booking",
      p_id: "id",
    });
  });
});
