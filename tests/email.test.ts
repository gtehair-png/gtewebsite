import { beforeEach, describe, it, expect, vi } from "vitest";
const state = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  send: vi.fn(),
  subscriber: "verified",
}));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: state.send };
  },
}));
vi.mock("@/lib/server", () => ({
  site: () => "https://gtehair.co.uk",
  db: () => ({
    rpc: async () => ({ data: state.jobs, error: null }),
    from: () => ({
      update: () => ({ eq: async () => ({ error: null }) }),
      select: () => ({
        eq: () => ({
          single: async () => ({ data: { status: state.subscriber } }),
          maybeSingle: async () => ({ data: null }),
        }),
      }),
    }),
  }),
}));
import { deliverEmails, emailTemplate } from "../src/lib/email";
beforeEach(() => {
  state.send.mockReset();
  state.send.mockResolvedValue({ data: { id: "email_test" }, error: null });
  state.subscriber = "verified";
  process.env.RESEND_API_KEY = "re_unit_test_only";
  process.env.EMAIL_TEST_MODE = "true";
  process.env.EMAIL_TEST_RECIPIENT = "gtehair@gmail.com";
  process.env.REPLY_TO_EMAIL = "gtehair@gmail.com";
  state.jobs = [
    {
      id: "job-1",
      recipient: "customer@example.invalid",
      kind: "booking",
      subject: "GTE Hair | New Booking",
      attempts: 1,
      payload: {
        customer: { name: "<script>unsafe</script>" },
        reference: "BOOK-TEST",
        service: "Medium Braids",
        starts_at: "2027-01-10T10:00:00Z",
        total_cents: 6500,
        deposit_cents: 500,
        options: { long: false },
      },
    },
  ];
});
describe("authorised email delivery", () => {
  it("routes customer mail only to the authorised test recipient and sets reply-to and subject prefix", async () => {
    await deliverEmails();
    expect(state.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "gtehair@gmail.com",
        replyTo: "gtehair@gmail.com",
        subject: "GTE Hair | New Booking [TEST]",
        from: "GTE Hair Bookings <bookings@gtehair.co.uk>",
      }),
      { idempotencyKey: "job-1" },
    );
    const html = state.send.mock.calls[0][0].html;
    expect(html).toContain("€65.00");
    expect(html).toContain("€5.00");
    expect(html).toContain("€60.00");
    expect(html).not.toContain("<script>");
  });
  it("does not send queued marketing after consent withdrawal", async () => {
    state.subscriber = "unsubscribed";
    state.jobs = [
      {
        id: "job-2",
        recipient: "customer@example.invalid",
        kind: "marketing",
        subject: "Updates",
        attempts: 1,
        payload: { subscriber_id: "sub-1", text: "Updates", token: "abc" },
      },
    ];
    await deliverEmails();
    expect(state.send).not.toHaveBeenCalled();
  });
  it("keeps production sending disabled until domain verification is recorded", async () => {
    process.env.EMAIL_TEST_MODE = "false";
    process.env.RESEND_DOMAIN_VERIFIED = "false";
    expect((await deliverEmails()).configured).toBe(false);
    expect(state.send).not.toHaveBeenCalled();
  });
  it("escapes all template content", () => {
    expect(
      emailTemplate("<b>Title</b>", ["<img src=x onerror=alert(1)>"]),
    ).toContain("&lt;img");
  });
});
