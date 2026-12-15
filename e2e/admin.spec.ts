import { test, expect } from "@playwright/test";
const product = {
  id: "premium-x-pression",
  slug: "premium-x-pression",
  name: "PREMIUM X-PRESSION",
  description: "Owner supplied hair",
  price_cents: 3700,
  sale_price_cents: 3000,
  image_url: null,
  active: true,
};
test("admin edits publish to a separately open storefront and refresh without reload", async ({
  page,
  context,
}) => {
  const data: Record<string, Record<string, unknown>[]> = {
    products: [{ ...product }],
    product_variants: [],
    services: [],
    service_options: [],
    business_hours: [],
    blocked_dates: [],
    business_settings: [],
    appointments: [],
    appointment_reservations: [],
    calendar: [],
    _overview: [{}],
  };
  await context.route("**/api/admin/data", (route) =>
    route.fulfill({ json: data }),
  );
  await context.route("**/api/admin/save", async (route) => {
    const { table, value } = route.request().postDataJSON();
    const i = data[table].findIndex((r) => r.id === value.id);
    if (i === -1) data[table].push(value);
    else data[table][i] = value;
    await route.fulfill({ json: { ok: true } });
  });
  await context.route("**/api/catalogue", (route) =>
    route.fulfill({
      json: {
        products: data.products
          .filter((p) => p.active)
          .map((p) => ({
            ...p,
            variants: data.product_variants.filter(
              (v) => v.product_id === p.id && v.active,
            ),
          })),
        services: [],
        connected: true,
        bookingPolicy: { version: "1", content: [], approved: false },
        deposit: 500,
        fulfilment: {
          collection_enabled: false,
          delivery_enabled: false,
          delivery_cents: null,
        },
      },
    }),
  );
  const shop = await context.newPage();
  await shop.clock.install();
  await shop.goto("/hair");
  await page.goto("/admin/products");
  await page.getByRole("button", { name: "EDIT", exact: true }).click();
  await page.getByLabel("NAME", { exact: true }).fill("UPDATED OWNER PRODUCT");
  await page.getByLabel("SALE PRICE (€)", { exact: true }).fill("28.50");
  await page.getByRole("button", { name: "SAVE RECORD", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("SAVED");
  expect(data.products[0].sale_price_cents).toBe(2850);
  await shop.clock.fastForward(16000);
  await expect(
    shop.getByRole("heading", { name: "UPDATED OWNER PRODUCT" }),
  ).toBeVisible();
  await expect(shop.locator(".product .price")).toContainText("€28.50");
  await page.getByRole("button", { name: "EDIT", exact: true }).click();
  await page.getByLabel("PUBLISHED / AVAILABLE", { exact: true }).uncheck();
  await page.getByRole("button", { name: "SAVE RECORD", exact: true }).click();
  await expect(page.getByRole("button", { name: "CLOSE EDITOR" })).toHaveCount(
    0,
  );
  await shop.clock.fastForward(16000);
  await expect(
    shop.getByRole("heading", { name: "UPDATED OWNER PRODUCT" }),
  ).toHaveCount(0);
});
test("admin stock controls use product selection and calendar exposes safe setup status", async ({
  page,
}) => {
  const data = {
    products: [product],
    product_variants: [],
    services: [],
    appointments: [],
    appointment_reservations: [],
    calendar: [],
    _overview: [{}],
  };
  await page.route("**/api/admin/data", (route) =>
    route.fulfill({ json: data }),
  );
  await page.route("**/api/admin/google/status", (route) =>
    route.fulfill({
      json: {
        configured: false,
        connected: false,
        migrationRequired: false,
        jobs: [],
      },
    }),
  );
  await page.goto("/admin/inventory");
  await page.getByRole("button", { name: "ADD PRODUCT VARIANTS" }).click();
  await page.getByLabel("PRODUCT", { exact: true }).selectOption(product.id);
  await page.getByLabel("STOCK", { exact: true }).fill("5");
  await expect(page.getByLabel("STOCK", { exact: true })).toHaveValue("5");
  await page.goto("/admin/calendar");
  await expect(
    page.getByRole("region", { name: "Google Calendar connection" }),
  ).toContainText("Server setup required");
  await expect(
    page.getByRole("button", { name: "CONNECT GOOGLE CALENDAR", exact: true }),
  ).toHaveCount(0);
});
