"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type Product,
  type Service,
  type Variant,
  eur,
  policies,
} from "@/lib/catalogue";
import { Dialog } from "./dialog";
import { ConsentPanels } from "./consent-panels";
import { Booking } from "./booking";
export type BagItem = {
  variant_id: string;
  quantity: number;
  product_id: string;
};
export async function api(path: string, body?: unknown) {
  const response = await fetch(
    `/api/${path}`,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}
export function Storefront({
  products: initialProducts,
  services: initialServices,
  connected: initiallyConnected,
  initialTab = "hair",
  initialProduct = null,
  bookingPolicy: initialBookingPolicy = {
    version: "1",
    content: policies,
    approved: false,
  },
  deposit: initialDeposit = 500,
  fulfilment: initialFulfilment = {
    collection_enabled: false,
    delivery_enabled: false,
    delivery_cents: null,
  },
}: {
  products: Product[];
  services: Service[];
  connected: boolean;
  initialTab?: "hair" | "appointments";
  initialProduct?: Product | null;
  bookingPolicy?: import("@/lib/catalogue").BookingPolicy;
  deposit?: number;
  fulfilment?: {
    collection_enabled: boolean;
    delivery_enabled: boolean;
    delivery_cents: number | null;
  };
}) {
  const [live, setLive] = useState({
    products: initialProducts,
    services: initialServices,
    connected: initiallyConnected,
    bookingPolicy: initialBookingPolicy,
    deposit: initialDeposit,
    fulfilment: initialFulfilment,
  });
  const { products, services, connected, bookingPolicy, deposit, fulfilment } =
    live;
  useEffect(() => {
    let controller: AbortController | null = null;
    async function refresh() {
      if (document.visibilityState === "hidden" || controller) return;
      controller = new AbortController();
      try {
        const response = await fetch("/api/catalogue", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.ok) setLive(await response.json());
      } catch {
        /* Keep the last valid catalogue during a temporary outage. */
      } finally {
        controller = null;
      }
    }
    const interval = setInterval(() => void refresh(), 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      controller?.abort();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const [tab, setTab] = useState<"hair" | "appointments">(initialTab),
    [menu, setMenu] = useState(false),
    [bagOpen, setBagOpen] = useState(false),
    [selectedProduct, setProduct] = useState<Product | null>(initialProduct),
    [selectedService, setService] = useState<Service | null>(null),
    [extensions, setExtensions] = useState(false),
    [bag, setBag] = useState<BagItem[]>([]),
    [hydrated, setHydrated] = useState(false),
    [cookies, setCookies] = useState(false);
  const product = selectedProduct
    ? products.find((p) => p.id === selectedProduct.id) || null
    : null;
  const service = selectedService
    ? services.find((s) => s.id === selectedService.id) || null
    : null;
  const router = useRouter();
  function chooseTab(next: "hair" | "appointments") {
    setTab(next);
    router.push(next === "hair" ? "/hair" : "/appointments", { scroll: false });
  }
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("gte-bag-v1") || "[]");
      if (Array.isArray(v))
        setBag(
          v.filter(
            (i) =>
              typeof i.variant_id === "string" &&
              Number.isInteger(i.quantity) &&
              i.quantity > 0 &&
              i.quantity <= 10,
          ),
        );
    } catch {}
    setHydrated(true);
    if (new URLSearchParams(location.search).get("bag") === "1")
      setBagOpen(true);
    if (new URLSearchParams(location.search).get("section") === "appointments")
      setTab("appointments");
    if (new URLSearchParams(location.search).get("cookies") === "1")
      setCookies(true);
  }, []);
  useEffect(() => {
    if (hydrated) localStorage.setItem("gte-bag-v1", JSON.stringify(bag));
  }, [bag, hydrated]);
  function add(p: Product, v: Variant, q: number) {
    setBag((old) => {
      const found = old.find((i) => i.variant_id === v.id);
      if (found)
        return old.map((i) =>
          i.variant_id === v.id
            ? { ...i, quantity: Math.min(v.stock, 10, i.quantity + q) }
            : i,
        );
      return [...old, { product_id: p.id, variant_id: v.id, quantity: q }];
    });
    setProduct(null);
    setBagOpen(true);
  }
  return (
    <>
      <nav className="main-nav" aria-label="Main navigation">
        <button
          className="icon-button"
          aria-label="Open menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? "×" : "+"}
        </button>
        <div className="tabs">
          <button
            className={tab === "hair" ? "active" : ""}
            onClick={() => chooseTab("hair")}
            aria-current={tab === "hair" ? "page" : undefined}
          >
            HAIR
          </button>
          <button
            className={tab === "appointments" ? "active" : ""}
            onClick={() => chooseTab("appointments")}
            aria-current={tab === "appointments" ? "page" : undefined}
          >
            APPOINTMENTS
          </button>
        </div>
        <button
          className="icon-button bag-icon"
          aria-label={`Shopping bag, ${bag.reduce((a, i) => a + i.quantity, 0)} items`}
          onClick={() => setBagOpen(true)}
        >
          <svg
            width="23"
            height="27"
            viewBox="0 0 24 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="M4 8h16l2 18H2L4 8Z" />
            <path d="M8 9V6a4 4 0 0 1 8 0v3" />
          </svg>
          {bag.length > 0 && (
            <span>{bag.reduce((a, i) => a + i.quantity, 0)}</span>
          )}
        </button>
      </nav>
      <main id="main">
        {tab === "hair" ? (
          <section className="shop-section" aria-label="Hair catalogue">
            <div className="section-note">
              <span>THE HAIR EDIT</span>
              <span>
                {String(products.length).padStart(2, "0")} PRODUCT
                {products.length === 1 ? "" : "S"}
              </span>
            </div>
            <div className="product-grid">
              {products.map((p) => (
                <button
                  key={p.id}
                  className="product"
                  onClick={() => setProduct(p)}
                >
                  <div className="product-image">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} loading="lazy" />
                    ) : (
                      <div className="photo-placeholder">
                        <span>GTE HAIR</span>
                        <small>
                          PRODUCT PHOTOGRAPH
                          <br />
                          COMING SOON
                        </small>
                      </div>
                    )}
                    {p.sale_price_cents !== null && (
                      <span className="sale">SALE</span>
                    )}
                  </div>
                  <h1>{p.name}</h1>
                  <p className="price">
                    {p.sale_price_cents !== null && (
                      <del>{eur(p.price_cents)}</del>
                    )}{" "}
                    {eur(p.sale_price_cents ?? p.price_cents)}
                  </p>
                  <span className="product-status">
                    {p.variants.some((v) => v.active && v.stock > 0)
                      ? "VIEW PRODUCT"
                      : "AVAILABILITY TO BE CONFIRMED"}
                  </span>
                </button>
              ))}
            </div>
            <div className="quiet-note">HAIR, STYLED YOUR WAY.</div>
          </section>
        ) : (
          <section className="appointments-section">
            <div className="section-note">
              <span>TAKE A SEAT.</span>
              <span>EUROPE / DUBLIN</span>
            </div>
            <div className="appointment-intro">
              <h1>
                YOUR NEXT
                <br />
                GOOD HAIR DAY.
              </h1>
              <div>
                <p>CHOOSE YOUR STYLE. MAKE IT YOURS.</p>
                <p>{eur(deposit)} DEPOSIT · BALANCE ON THE DAY</p>
                <Link href="/policies/booking">READ OUR BOOKING POLICIES</Link>
              </div>
            </div>
            <div className="service-tabs">
              <button
                onClick={() => setExtensions(false)}
                className={!extensions ? "selected" : ""}
              >
                WITHOUT EXTENSIONS
              </button>
              <button
                onClick={() => setExtensions(true)}
                className={extensions ? "selected" : ""}
              >
                WITH EXTENSIONS
              </button>
            </div>
            {Array.from(
              new Set(
                services
                  .filter((s) => s.extensions === extensions)
                  .map((s) => s.category),
              ),
            ).map((c) => (
              <div className="service-group" key={c}>
                <h2>{c.toUpperCase()}</h2>
                <div className="service-list">
                  {services
                    .filter(
                      (s) => s.extensions === extensions && s.category === c,
                    )
                    .map((s) => (
                      <button key={s.id} onClick={() => setService(s)}>
                        <span>{s.name.toUpperCase()}</span>
                        <span>
                          {s.price_cents === null
                            ? "PRICE TO BE CONFIRMED"
                            : eur(s.price_cents)}
                        </span>
                        <span aria-hidden="true">+</span>
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </section>
        )}
      </main>
      {menu && (
        <Dialog label="MENU" onClose={() => setMenu(false)} drawer>
          <div className="menu-links">
            {[
              ["HAIR", "hair"],
              ["APPOINTMENTS", "appointments"],
            ].map(([label, t]) => (
              <button
                key={t}
                onClick={() => {
                  chooseTab(t as "hair" | "appointments");
                  setMenu(false);
                }}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => {
                setTab("appointments");
                setMenu(false);
              }}
            >
              PRICE LIST
            </button>
            {[
              ["BOOKING POLICIES", "booking"],
              ["CONTACT", "contact"],
              ["DELIVERY & RETURNS", "delivery"],
              ["PRIVACY POLICY", "privacy"],
              ["TERMS & CONDITIONS", "terms"],
            ].map(([label, slug]) => (
              <Link key={slug} href={`/policies/${slug}`}>
                {label}
              </Link>
            ))}
            <a
              href="https://www.instagram.com/gte_hair/"
              target="_blank"
              rel="noreferrer"
            >
              INSTAGRAM
            </a>
            <button
              onClick={() => {
                setMenu(false);
                setCookies(true);
              }}
            >
              COOKIE PREFERENCES
            </button>
          </div>
        </Dialog>
      )}
      {product && (
        <ProductDetails p={product} close={() => setProduct(null)} add={add} />
      )}
      {bagOpen && (
        <Bag
          bag={bag}
          products={products}
          fulfilment={fulfilment}
          update={setBag}
          close={() => setBagOpen(false)}
        />
      )}
      {service && (
        <Booking
          service={service}
          connected={connected}
          bookingPolicy={bookingPolicy}
          deposit={deposit}
          close={() => setService(null)}
        />
      )}
      <ConsentPanels
        forceOpen={cookies}
        onClose={() => setCookies(false)}
        suppressed={menu || !!product || !!service || bagOpen}
      />
    </>
  );
}
function ProductDetails({
  p,
  close,
  add,
}: {
  p: Product;
  close: () => void;
  add: (p: Product, v: Variant, q: number) => void;
}) {
  const variants = p.variants.filter((v) => v.active);
  const [variant, setVariant] = useState(variants[0]?.id || ""),
    [quantity, setQuantity] = useState(1),
    [photo, setPhoto] = useState<"front" | "back">("front");
  const v = variants.find((v) => v.id === variant);
  return (
    <Dialog label={p.name} onClose={close}>
      <div className="details-grid">
        <div className="product-image">
          {p.image_url ? (
            <img src={photo === "back" && p.back_image_url ? p.back_image_url : p.image_url} alt={`${p.name} · ${photo}`} />
          ) : (
            <div className="photo-placeholder">
              <small>
                DEVELOPMENT PLACEHOLDER
                <br />
                PRODUCT PHOTO REQUIRED
              </small>
            </div>
          )}
        </div>
        <div>
          {p.back_image_url && <div role="group" aria-label="Product photographs"><button type="button" aria-pressed={photo === "front"} onClick={() => setPhoto("front")}>1 · FRONT</button><button type="button" aria-pressed={photo === "back"} onClick={() => setPhoto("back")}>2 · BACK</button></div>}
          <p className="price">
            {p.sale_price_cents !== null && <del>{eur(p.price_cents)}</del>}{" "}
            {eur(p.sale_price_cents ?? p.price_cents)}
          </p>
          {p.sale_price_cents !== null && (
            <p>
              SAVE {eur(p.price_cents - p.sale_price_cents)} (
              {Math.round((1 - p.sale_price_cents / p.price_cents) * 100)}%)
            </p>
          )}
          <p className="prose">{p.description}</p>
          {variants.length > 0 && (
            <label>
              COLOUR / LENGTH
              <select
                value={variant}
                onChange={(e) => {
                  setVariant(e.target.value);
                  setQuantity(1);
                }}
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {[v.colour, v.length].filter(Boolean).join(" / ") ||
                      "STANDARD"}
                    {v.stock === 0 ? " — OUT OF STOCK" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            QUANTITY
            <input
              type="number"
              min="1"
              max={Math.min(10, v?.stock || 1)}
              value={quantity}
              onChange={(e) =>
                setQuantity(
                  Math.max(
                    1,
                    Math.min(10, v?.stock || 1, Number(e.target.value) || 1),
                  ),
                )
              }
            />
          </label>
          <p>
            {!v
              ? "STOCK AND VARIANTS AWAITING CONFIRMATION"
              : v.stock > 0
                ? "IN STOCK"
                : "OUT OF STOCK"}
          </p>
          <button
            className="primary wide"
            disabled={!v || v.stock < quantity}
            onClick={() => v && add(p, v, quantity)}
          >
            ADD TO BAG
          </button>
        </div>
      </div>
    </Dialog>
  );
}
function Bag({
  bag,
  products,
  fulfilment,
  update,
  close,
}: {
  bag: BagItem[];
  products: Product[];
  fulfilment: {
    collection_enabled: boolean;
    delivery_enabled: boolean;
    delivery_cents: number | null;
  };
  update: (x: BagItem[]) => void;
  close: () => void;
}) {
  const [method, setMethod] = useState(
    fulfilment.collection_enabled ? "collection" : "delivery",
  );
  const [step, setStep] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [key] = useState(() => crypto.randomUUID());
  const lines = bag.map((i) => ({
    i,
    p: products.find((p) => p.id === i.product_id),
    v: products.flatMap((p) => p.variants).find((v) => v.id === i.variant_id),
  }));
  const total = lines.reduce(
    (a, { i, p }) =>
      a + (p ? (p.sale_price_cents ?? p.price_cents) * i.quantity : 0),
    0,
  );
  return (
    <Dialog label="YOUR BAG" onClose={close} drawer>
      {lines.length === 0 ? (
        <div className="empty">
          <p>YOUR BAG IS EMPTY.</p>
          <button onClick={close}>CONTINUE BROWSING</button>
        </div>
      ) : (
        <>
          <div className="bag-lines">
            {lines.map(({ i, p, v }) => (
              <div className="bag-line" key={i.variant_id}>
                {p?.image_url ? (
                  <img src={p.image_url} alt={p.name} />
                ) : (
                  <div className="bag-thumb">
                    PHOTO
                    <br />
                    PENDING
                  </div>
                )}
                <div>
                  <h3>{p?.name || "ITEM UNAVAILABLE"}</h3>
                  <p>{[v?.colour, v?.length].filter(Boolean).join(" / ")}</p>
                  <p>{p ? eur(p.sale_price_cents ?? p.price_cents) : ""}</p>
                  <div className="quantity">
                    <button
                      aria-label="Decrease quantity"
                      onClick={() =>
                        update(
                          bag.map((x) =>
                            x === i
                              ? { ...x, quantity: Math.max(1, x.quantity - 1) }
                              : x,
                          ),
                        )
                      }
                    >
                      −
                    </button>
                    <span>{i.quantity}</span>
                    <button
                      aria-label="Increase quantity"
                      disabled={!v || i.quantity >= Math.min(10, v.stock)}
                      onClick={() =>
                        update(
                          bag.map((x) =>
                            x === i ? { ...x, quantity: x.quantity + 1 } : x,
                          ),
                        )
                      }
                    >
                      +
                    </button>
                    <button onClick={() => update(bag.filter((x) => x !== i))}>
                      REMOVE
                    </button>
                  </div>
                  {(!v || v.stock < i.quantity) && (
                    <p role="alert">UNAVAILABLE. REMOVE OR UPDATE THIS ITEM.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="totals">
            <p>
              <span>SUBTOTAL</span>
              <span>{eur(total)}</span>
            </p>
            <p>
              <span>DELIVERY</span>
              <span>
                {method === "delivery" && fulfilment.delivery_cents !== null
                  ? eur(fulfilment.delivery_cents)
                  : "COLLECTION"}
              </span>
            </p>
            <p>
              <span>TOTAL</span>
              <span>
                {eur(
                  total +
                    (method === "delivery"
                      ? (fulfilment.delivery_cents ?? 0)
                      : 0),
                )}
              </span>
            </p>
          </div>
          {!step ? (
            <button
              className="primary wide"
              disabled={lines.some((l) => !l.v || l.v.stock < l.i.quantity)}
              onClick={() => setStep(true)}
            >
              CHECKOUT
            </button>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                const f = new FormData(e.currentTarget);
                try {
                  const data = await api("checkout", {
                    kind: "order",
                    key,
                    items: bag.map(({ variant_id, quantity }) => ({
                      variant_id,
                      quantity,
                    })),
                    customer: {
                      name: `${f.get("first")} ${f.get("last")}`,
                      email: f.get("email"),
                      phone: f.get("phone"),
                    },
                    fulfilment: f.get("fulfilment"),
                    address: f.get("address"),
                  });
                  location.assign(data.url);
                } catch (e) {
                  setError((e as Error).message);
                  setBusy(false);
                }
              }}
            >
              <div className="field-row">
                <label>
                  FIRST NAME
                  <input name="first" autoComplete="given-name" required />
                </label>
                <label>
                  LAST NAME
                  <input name="last" autoComplete="family-name" required />
                </label>
              </div>
              <CustomerFields name={false} />
              <label>
                FULFILMENT
                <select
                  name="fulfilment"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {fulfilment.collection_enabled && (
                    <option value="collection">COLLECTION</option>
                  )}
                  {fulfilment.delivery_enabled &&
                    fulfilment.delivery_cents !== null && (
                      <option value="delivery">DELIVERY</option>
                    )}
                </select>
              </label>
              <label>
                DELIVERY ADDRESS
                <textarea name="address" autoComplete="street-address" />
              </label>
              <p>
                Only business-configured delivery or collection options can
                proceed. Final stock and totals are checked securely.
              </p>
              <button
                className="primary wide"
                disabled={
                  busy ||
                  (!fulfilment.collection_enabled &&
                    !fulfilment.delivery_enabled)
                }
              >
                {busy ? "CHECKING…" : "CONTINUE TO SECURE PAYMENT"}
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
export function CustomerFields({ name = true }: { name?: boolean }) {
  return (
    <>
      {name && (
        <label>
          FULL NAME
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
      )}
      <label>
        EMAIL
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </label>
      <label>
        PHONE NUMBER
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          minLength={6}
          maxLength={30}
        />
      </label>
    </>
  );
}
