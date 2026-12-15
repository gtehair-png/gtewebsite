import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/server", () => ({
  requireAdmin: vi.fn().mockRejectedValue(new Error("Sign in required")),
  sameOrigin: vi.fn().mockImplementation(() => {
    throw new Error("Origin rejected");
  }),
  db: vi.fn(),
  rpc: vi.fn(),
  site: () => "https://www.gtehair.co.uk",
}));
import { GET, POST } from "../src/app/api/admin/google/[action]/route";
describe("Google administration boundaries", () => {
  it("denies unauthenticated status and connect requests", async () => {
    for (const action of ["status", "connect", "callback"]) {
      const response = await GET(
        new Request(`https://www.gtehair.co.uk/api/admin/google/${action}`),
        { params: Promise.resolve({ action }) },
      );
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain("refresh_token");
    }
  });
  it("denies cross-origin mutations", async () => {
    expect(
      (
        await POST(
          new Request("https://www.gtehair.co.uk/api/admin/google/sync", {
            method: "POST",
            headers: { origin: "https://example.com" },
          }),
          { params: Promise.resolve({ action: "sync" }) },
        )
      ).status,
    ).toBe(400);
  });
});
