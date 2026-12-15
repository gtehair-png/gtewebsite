import { test, expect } from "@playwright/test";
test("original branding, default hair, sale price and responsive layout", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: /GTE Hair — original/ }),
  ).toHaveAttribute("src", "/gte-hair-comb-logo.png");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const hair = nav.getByRole("button", { name: "HAIR", exact: true });
  const appointments = nav.getByRole("button", {
    name: "APPOINTMENTS",
    exact: true,
  });
  const [a, b] = await Promise.all([
    hair.boundingBox(),
    appointments.boundingBox(),
  ]);
  expect(a!.x).toBeLessThan(b!.x);
  await expect(page.locator(".product .price")).toContainText("€37.00");
  await expect(page.locator(".product .price")).toContainText("€30.00");
  await page.getByRole("button", { name: "REJECT ALL", exact: true }).click();
  await page.getByRole("button", { name: /SALE PREMIUM X-PRESSION/ }).click();
  await expect(page.getByRole("button", { name: "ADD TO BAG" })).toBeDisabled();
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});
test("shareable appointments, price adjustment and missing availability", async ({
  page,
}) => {
  await page.goto("/appointments");
  await page.getByRole("button", { name: "REJECT ALL", exact: true }).click();
  await page
    .getByRole("button", { name: "WITH EXTENSIONS", exact: true })
    .click();
  await page.getByRole("button", { name: "MEDIUM BRAIDS €65.00" }).click();
  await page.getByRole("radio", { name: /LOWER BACK/ }).check();
  await expect(page.locator(".booking-summary")).toContainText("€75.00");
  await page.getByRole("button", { name: "CHOOSE DATE & TIME" }).click();
  await expect(
    page.getByRole("button", { name: "CONTINUE", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("BOOKING TIMES WILL OPEN", { exact: false }),
  ).toBeVisible();
});
test("cookie rejection persists and preferences can change", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "REJECT ALL", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "WE USE COOKIES" }),
  ).not.toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("gte-consent-v1")!).marketing,
    ),
  ).toBe(false);
  await page
    .getByRole("button", { name: "COOKIE PREFERENCES", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "COOKIE PREFERENCES" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "SAVE PREFERENCES" }).click();
});
test("private admin APIs deny access and unsigned payments are rejected", async ({
  request,
}) => {
  const admin = await request.get("/api/admin/data");
  expect([400, 401]).toContain(admin.status());
  const fake = await request.post("/api/webhooks/stripe", {
    data: { type: "checkout.session.completed" },
  });
  expect(fake.status()).toBe(400);
  const cross = await request.post("/api/checkout", {
    headers: { Origin: "https://unrelated.invalid" },
    data: {},
  });
  expect(cross.status()).toBe(400);
});
test("direct product and policies routes work without asserting payment success", async ({
  page,
}) => {
  await page.goto("/hair/premium-x-pression");
  await expect(
    page.getByRole("dialog", { name: "PREMIUM X-PRESSION" }),
  ).toBeVisible();
  await page.goto("/booking-policies");
  await expect(
    page.getByRole("heading", { name: "BOOKING POLICIES", exact: true }),
  ).toBeVisible();
  await page.goto("/checkout/cancelled");
  await expect(
    page.getByRole("heading", { name: "CHECKOUT CANCELLED" }),
  ).toBeVisible();
});
