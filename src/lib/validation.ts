import { z } from "zod";
export const email = z
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
export const customer = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  phone: z.string().trim().min(6).max(30),
  notes: z.string().trim().max(1000).default(""),
});
export const checkout = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("booking"),
    key: z.uuid(),
    service_id: z.string().min(1).max(200),
    long: z.boolean(),
    start: z.iso.datetime({ offset: true }),
    customer,
    policies: z.literal(true),
    policy_version: z.string().min(1).max(100),
  }),
  z.object({
    kind: z.literal("order"),
    key: z.uuid(),
    items: z
      .array(
        z.object({ variant_id: z.uuid(), quantity: z.int().min(1).max(10) }),
      )
      .min(1)
      .max(20),
    customer,
    fulfilment: z.enum(["collection", "delivery"]),
    address: z.string().trim().max(500).optional(),
  }),
]);
export const newsletter = z.object({ email, consent: z.literal(true) });
export const productInput = z
  .object({
    id: z.string().min(1).max(100),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(2).max(160),
    description: z.string().max(3000),
    price_cents: z.int().min(1),
    sale_price_cents: z.int().positive().nullable(),
    active: z.boolean(),
    image_url: z.url().nullable(),
    back_image_url: z.url().nullable().optional(),
  })
  .refine(
    (v) => v.sale_price_cents === null || v.sale_price_cents < v.price_cents,
    "Sale price must be below regular price",
  );
export const serviceInput = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(2).max(160),
  category: z.string().max(100),
  extensions: z.boolean(),
  price_cents: z.int().min(500).nullable(),
  duration_minutes: z.int().min(15).max(720).nullable(),
  length_option: z.boolean(),
  active: z.boolean(),
});
