export type Service = {
  id: string;
  name: string;
  category: string;
  extensions: boolean;
  price_cents: number | null;
  duration_minutes: number | null;
  length_option: boolean;
  length_surcharge_cents?: number;
  active: boolean;
};
export type Variant = {
  id: string;
  product_id: string;
  colour: string | null;
  length: string | null;
  stock: number;
  active: boolean;
};
export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  sale_price_cents: number | null;
  image_url: string | null;
  back_image_url?: string | null;
  active: boolean;
  variants: Variant[];
};
export const eur = (c: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(
    c / 100,
  );
const services: Service[] = [];
function add(
  category: string,
  extensions: boolean,
  items: [string, number | null][],
  length_option = false,
) {
  for (const [name, price] of items)
    services.push({
      id: `${extensions ? "with" : "without"}-${category}-${name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-"),
      name,
      category,
      extensions,
      price_cents: price === null ? null : price * 100,
      duration_minutes: null,
      length_option,
      active: true,
    });
}
for (const kind of ["Braids", "Twists"]) {
  add(kind, false, [
    [`Large ${kind}`, 30],
    [`Medium ${kind}`, 35],
    [`Small ${kind}`, 40],
  ]);
  add(
    kind,
    true,
    [
      [`Large ${kind}`, 55],
      [`Medium ${kind}`, 65],
      [`Small ${kind}`, 75],
    ],
    true,
  );
}
add("Locs", false, [
  ["Loc Retwists", 35],
  ["Instant / Starter Locs", 60],
  ["Barrel Twists including Retwists", 40],
  ["Two Strand Twists including Retwists", 40],
  ["Barrel Twists", 30],
  ["Two Strand Twists", 30],
]);
add("Additional", false, [
  ["Cornrows", null],
  ["Pop Smoke Braids", null],
  ["Cornrows into Twists / Braids", null],
  ["Flat Twists", null],
  ["Cornrows with Design", null],
]);
add(
  "Locs",
  true,
  [
    ["Large Locs", 50],
    ["Medium Locs", 60],
    ["Small Locs", 70],
  ],
  true,
);
add(
  "Boho Braids / Twists",
  true,
  [
    ["Large Boho Braids / Twists", 65],
    ["Medium Boho Braids / Twists", 75],
    ["Small Boho Braids / Twists", 85],
  ],
  true,
);
add(
  "Fulani",
  true,
  [
    ["Fulani Sew In", 50],
    ["Fulani Braids / Twists", 60],
    ["Fulani Boho Braids / Twists", 70],
  ],
  true,
);
export const initialServices = services;
export const initialProducts: Product[] = [
  {
    id: "premium-x-pression",
    slug: "premium-x-pression",
    name: "PREMIUM X-PRESSION",
    description:
      "Product details, colours and lengths will be added by GTE Hair before this product goes on sale.",
    price_cents: 3700,
    sale_price_cents: 3000,
    image_url: null,
    active: true,
    variants: [],
  },
];
export const policies = [
  [
    "HAIR PREPARATION",
    "Arrive with your hair thoroughly washed and blow-dried.",
  ],
  [
    "PAYMENTS",
    "A €5 deposit secures your appointment. Pay the remaining balance on the appointment day.",
  ],
  [
    "HAIR PROVISION",
    "Bring all braiding hair and extensions at least one week before your appointment. Braiding hair is also available to purchase through the website when in stock.",
  ],
  [
    "APPOINTMENT TIME",
    "Please arrive on time. A €5 late fee applies after 10 minutes. Appointments are cancelled after 25 minutes.",
  ],
  [
    "ARRIVAL",
    "Only the person with the appointment may attend. Additional guests will be turned away.",
  ],
];
export function serviceTotal(s: Service, long: boolean) {
  if (s.price_cents === null) throw new Error("Price requires confirmation");
  return (
    s.price_cents +
    (s.length_option && long ? (s.length_surcharge_cents ?? 1000) : 0)
  );
}

export type BookingPolicy = {
  version: string;
  content: string[][];
  approved: boolean;
};
