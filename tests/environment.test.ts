import { it, expect } from "vitest";
import { environmentSchema } from "../src/lib/env";
it("defaults to test emails and rejects unsupported currency/timezone", () => {
  const v = environmentSchema.parse({});
  expect(v.EMAIL_TEST_MODE).toBe("true");
  expect(v.ENABLE_LIVE_PAYMENTS).toBe("false");
  expect(v.EMAIL_TEST_RECIPIENT).toBe("gtehair@gmail.com");
  expect(
    environmentSchema.safeParse({ BUSINESS_CURRENCY: "USD" }).success,
  ).toBe(false);
});
