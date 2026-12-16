"use client";
import { useEffect, useState } from "react";
import { api } from "./storefront";
import { eur } from "@/lib/catalogue";
import { GoogleCalendarPanel } from "./admin-calendar";
type Row = Record<string, unknown>;
const templates: Record<string, Row> = {
  customers: { id: "", name: "", phone: null },
  products: {
    id: "",
    slug: "",
    name: "",
    description: "",
    price_cents: 0,
    sale_price_cents: null,
    image_url: null,
    back_image_url: null,
    active: false,
  },
  product_variants: {
    product_id: "",
    colour: null,
    length: null,
    stock: 0,
    active: false,
  },
  service_options: {
    service_id: "",
    name: "long_length",
    surcharge_cents: 1000,
    active: true,
  },
  services: {
    id: "",
    name: "",
    category: "",
    extensions: false,
    price_cents: null,
    duration_minutes: null,
    length_option: false,
    active: true,
  },
  business_hours: { weekday: 1, opens: "", closes: "" },
  business_settings: {
    key: "booking",
    value: {
      timezone: "Europe/Dublin",
      buffer_minutes: 0,
      notice_hours: 0,
      horizon_days: 120,
      deposit_cents: 500,
    },
  },
};
export function Admin({
  initialTab = "appointments",
}: {
  initialTab?: string;
}) {
  const [data, setData] = useState<Record<string, Row[]> | null>(null),
    [tab, setTab] = useState(initialTab),
    [message, setMessage] = useState(""),
    [edit, setEdit] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [loadError, setLoadError] = useState(""),
    [loading, setLoading] = useState(true),
    [photoBusy, setPhotoBusy] = useState(false);
  async function load() {
    try {
      setData(await api("admin/data"));
      setLoadError("");
    } catch (e) {
      setData(null);
      setLoadError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function action(path: string, body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const result = await api(path, body);
      if (
        path === "admin/privacy" &&
        (body as { action: string }).action === "export"
      ) {
        const blob = new Blob([JSON.stringify(result, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "customer-data.json";
        a.click();
        URL.revokeObjectURL(url);
      }
      setMessage(
        path === "admin/history"
          ? JSON.stringify(result, null, 2)
          : result.message || "SAVED",
      );
      await load();
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <p role="status">LOADING PRIVATE ADMINISTRATION…</p>;
  if (!data)
    return (
      <>
        <h1>GTE HAIR / ADMIN</h1>
        <p>PRIVATE BUSINESS ACCESS</p>
        {loadError && <p role="status">{loadError}</p>}
        <form
          style={{ maxWidth: 430 }}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await action("admin/login", {
              email: f.get("email"),
              password: f.get("password"),
            });
          }}
        >
          <label>
            EMAIL
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            PASSWORD
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button className="primary wide" disabled={busy}>
            SIGN IN
          </button>
        </form>
        {message && <p role="alert">{message}</p>}
      </>
    );
  return (
    <>
      <div className="dialog-heading">
        <h1>GTE HAIR / ADMIN</h1>
        <button onClick={() => action("admin/logout", {})}>SIGN OUT</button>
      </div>
      <div className="admin-metrics">
        {[
          ["TODAY’S APPOINTMENTS", "today", false],
          ["UPCOMING APPOINTMENTS", "upcoming", false],
          ["NEW HAIR ORDERS", "new_orders", false],
          ["ORDER SALES", "sales", true],
          ["DEPOSITS RECEIVED", "deposits", true],
          ["OUTSTANDING BALANCES", "balances", true],
          ["AVAILABLE INVENTORY", "inventory", false],
          ["LOW-STOCK VARIANTS", "low_stock", false],
          ["VERIFIED SUBSCRIBERS", "subscribers", false],
        ].map(([label, key, money]) => (
          <div key={String(key)}>
            <small>{label}</small>
            <strong>
              {money
                ? eur(Number(data._overview?.[0]?.[String(key)] ?? 0))
                : String(data._overview?.[0]?.[String(key)] ?? 0)}
            </strong>
          </div>
        ))}
      </div>
      <nav className="admin-primary" aria-label="Business sections">
        <button
          className={
            ["products", "product_variants"].includes(tab) ? "selected" : ""
          }
          onClick={() => {
            setTab("products");
            setEdit("");
            setSearch("");
          }}
        >
          HAIR PRODUCTS
        </button>
        <button
          className={
            [
              "appointments",
              "services",
              "service_options",
              "business_hours",
              "blocked_dates",
              "calendar",
            ].includes(tab)
              ? "selected"
              : ""
          }
          onClick={() => {
            setTab("appointments");
            setEdit("");
            setSearch("");
          }}
        >
          APPOINTMENTS
        </button>
      </nav>
      <p className="admin-help">
        Changes save to Supabase. Published items update on open storefronts
        within 15 seconds and on the next visit.
      </p>
      <nav className="admin-tabs" aria-label="Administration">
        {(["products", "product_variants"].includes(tab)
          ? ["products", "product_variants"]
          : [
                "appointments",
                "services",
                "service_options",
                "business_hours",
                "blocked_dates",
                "calendar",
              ].includes(tab)
            ? [
                "appointments",
                "services",
                "service_options",
                "business_hours",
                "blocked_dates",
                "calendar",
              ]
            : [tab]
        ).map((t) => (
          <button
            key={t}
            className={tab === t ? "selected" : ""}
            onClick={() => {
              setTab(t);
              setEdit("");
              setSearch("");
            }}
          >
            {(
              {
                products: "PRODUCTS",
                product_variants: "VARIANTS & STOCK",
                business_hours: "WORKING HOURS",
                blocked_dates: "BLOCKED DATES",
                service_options: "LENGTH OPTIONS",
                calendar: "CALENDARS",
              } as Record<string, string>
            )[t] || t.toUpperCase()}
          </button>
        ))}
      </nav>
      <details className="admin-advanced">
        <summary>ORDERS, CUSTOMERS & BUSINESS SETTINGS</summary>
        <nav className="admin-tabs" aria-label="Additional administration">
          {Object.keys(data)
            .filter(
              (t) =>
                !t.startsWith("_") &&
                ![
                  "products",
                  "product_variants",
                  "appointments",
                  "services",
                  "service_options",
                  "business_hours",
                  "blocked_dates",
                  "calendar",
                ].includes(t),
            )
            .map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setEdit("");
                  setSearch("");
                }}
              >
                {t.replaceAll("_", " ").toUpperCase()}
              </button>
            ))}
        </nav>
      </details>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <label>
        SEARCH CURRENT VIEW
        <input value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      {templates[tab] && tab !== "customers" && (
        <button
          onClick={() =>
            setEdit(
              JSON.stringify(
                {
                  ...templates[tab],
                  ...(["products", "services"].includes(tab)
                    ? { id: crypto.randomUUID() }
                    : {}),
                },
                null,
                2,
              ),
            )
          }
        >
          ADD {tab.replaceAll("_", " ").toUpperCase()}
        </button>
      )}
      {edit && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const raw = JSON.parse(edit);
              const allowed = Object.keys(templates[tab]);
              if (tab === "business_hours") allowed.push("id");
              if (["product_variants", "service_options"].includes(tab))
                allowed.push("id");
              const value = Object.fromEntries(
                Object.entries(raw).filter(([k]) => allowed.includes(k)),
              );
              const saved = await action("admin/save", { table: tab, value });
              if (saved) setEdit("");
            } catch {
              setMessage("Please provide valid JSON and required fields.");
            }
          }}
        >
          <p>EDIT DETAILS · PRICES IN EURO. DURATIONS IN MINUTES.</p>
          <RecordFields value={edit} change={setEdit} data={data} />
          {tab === "products" && (
            <ProductPhoto
              edit={edit}
              change={setEdit}
              message={setMessage}
              uploadingChanged={setPhotoBusy}
            />
          )}
          <button className="primary" disabled={busy || photoBusy}>
            SAVE RECORD
          </button>
          <button type="button" onClick={() => setEdit("")}>
            CLOSE EDITOR
          </button>
        </form>
      )}
      {tab === "newsletter_subscribers" && (
        <>
          <a href="/api/admin/export" download>
            EXPORT VERIFIED SUBSCRIBERS
          </a>
          <p>
            Only verified, consenting subscribers are included. Every campaign
            includes an unsubscribe link.
          </p>
          <Campaign action={action} />
        </>
      )}
      {tab === "calendar" && (
        <>
          <GoogleCalendarPanel />
          <Calendar rows={data.appointment_reservations} />
        </>
      )}
      {tab !== "calendar" && (
        <div className="admin-table">
          <table>
            <thead>
              <tr>
                <th>RECORD</th>
                <th>DETAILS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {(data[tab] || [])
                .filter((row) =>
                  JSON.stringify(row)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .map((row, index) => (
                  <tr key={String(row.id || row.key || index)}>
                    <td>
                      {String(
                        row.name ||
                          row.reference ||
                          row.email ||
                          row.key ||
                          row.id,
                      )}
                    </td>
                    <td>
                      <RecordSummary tab={tab} row={row} data={data} />
                    </td>
                    <td>
                      {tab === "customers" && (
                        <button
                          onClick={() =>
                            action("admin/history", { email: row.email })
                          }
                        >
                          VIEW HISTORY
                        </button>
                      )}
                      {templates[tab] && (
                        <button
                          onClick={() => setEdit(JSON.stringify(row, null, 2))}
                        >
                          EDIT
                        </button>
                      )}
                      {tab === "blocked_dates" && (
                        <button
                          onClick={() =>
                            action("admin/unblock", { id: row.id })
                          }
                        >
                          REMOVE BLOCK
                        </button>
                      )}
                      {tab === "business_hours" && (
                        <button
                          onClick={() =>
                            action("admin/delete-hours", { id: row.id })
                          }
                        >
                          REMOVE WINDOW
                        </button>
                      )}
                      {tab === "appointments" && (
                        <>
                          <button
                            onClick={() =>
                              action("admin/appointment", {
                                id: row.id,
                                action: "complete",
                              })
                            }
                          >
                            COMPLETE
                          </button>
                          <button
                            onClick={() => {
                              const amount = prompt(
                                "Total balance paid on the day, in euro cents (excluding deposit).",
                              );
                              if (amount !== null)
                                void action("admin/balance", {
                                  id: row.id,
                                  cents: Number(amount),
                                });
                            }}
                          >
                            RECORD BALANCE
                          </button>
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  "Cancel this appointment? Refunds are a separate authorised action.",
                                )
                              )
                                void action("admin/appointment", {
                                  id: row.id,
                                  action: "cancel",
                                });
                            }}
                          >
                            CANCEL
                          </button>
                          <button
                            onClick={() => {
                              const start = prompt(
                                "Enter new appointment time with timezone, e.g. 2027-01-12T10:00:00+00:00. Use the availability calendar to check working hours.",
                              );
                              if (start)
                                void action("admin/appointment", {
                                  id: row.id,
                                  action: "reschedule",
                                  start,
                                });
                            }}
                          >
                            RESCHEDULE
                          </button>
                        </>
                      )}
                      {tab === "orders" && row.status === "paid" && (
                        <button
                          onClick={() => {
                            const tracking = prompt(
                              "Tracking reference or URL (optional)",
                              "",
                            );
                            if (tracking !== null)
                              void action("admin/order", {
                                id: row.id,
                                status: "dispatched",
                                tracking,
                              });
                          }}
                        >
                          MARK DISPATCHED
                        </button>
                      )}
                      {tab === "orders" && row.status === "dispatched" && (
                        <button
                          onClick={() =>
                            action("admin/order", {
                              id: row.id,
                              status: "completed",
                              tracking: row.tracking || "",
                            })
                          }
                        >
                          COMPLETE
                        </button>
                      )}
                      {tab === "payments" && row.status === "paid" && (
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                "Authorise a full refund through Stripe? This does not automatically restock hair or cancel an appointment.",
                              )
                            )
                              void action("admin/refund", {
                                payment_id: row.id,
                                confirmed: true,
                              });
                          }}
                        >
                          AUTHORISE REFUND
                        </button>
                      )}
                      {tab === "email_logs" && (
                        <button
                          onClick={() => action("admin/resend", { id: row.id })}
                        >
                          RESEND
                        </button>
                      )}
                      {tab === "newsletter_subscribers" &&
                        row.status !== "unsubscribed" && (
                          <button
                            onClick={() =>
                              action("admin/unsubscribe", { id: row.id })
                            }
                          >
                            UNSUBSCRIBE
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === "appointments" && (
        <details>
          <summary>CREATE A MANUAL APPOINTMENT</summary>
          <p>
            Use a configured service ID and a future time from its availability.
            This records a booking with no online deposit; its full price
            remains payable.
          </p>
          <Manual action={action} services={data.services} />
        </details>
      )}
      {tab === "customers" && <Privacy action={action} />}{" "}
      {tab === "blocked_dates" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action("admin/block", {
              start: f.get("start"),
              end: f.get("end"),
              reason: f.get("reason"),
            });
          }}
        >
          <h2>BLOCK TIME / HOLIDAY</h2>
          <label>
            START (ISO WITH OFFSET)
            <input
              name="start"
              placeholder="2027-01-01T00:00:00+00:00"
              required
            />
          </label>
          <label>
            END (ISO WITH OFFSET)
            <input name="end" required />
          </label>
          <label>
            REASON
            <input name="reason" required />
          </label>
          <button disabled={busy}>BLOCK TIME</button>
        </form>
      )}
    </>
  );
}
function Manual({
  action,
  services,
}: {
  services: Row[];
  action: (path: string, body: unknown) => Promise<unknown>;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void action("admin/manual", {
          key: crypto.randomUUID(),
          service_id: f.get("service"),
          start: f.get("start"),
          long: f.get("long") === "on",
          customer: {
            name: f.get("name"),
            email: f.get("email"),
            phone: f.get("phone"),
            notes: f.get("notes") || "",
          },
        });
      }}
    >
      <label>
        SERVICE
        <select name="service" required>
          <option value="">SELECT SERVICE</option>
          {services
            .filter((s) => s.active && s.duration_minutes && s.price_cents)
            .map((s) => (
              <option key={String(s.id)} value={String(s.id)}>
                {String(s.name)} ·{" "}
                {s.extensions ? "WITH EXTENSIONS" : "WITHOUT EXTENSIONS"}
              </option>
            ))}
        </select>
      </label>
      {["start", "name", "email", "phone"].map((n) => (
        <label key={n}>
          {n.toUpperCase()}
          <input name={n} required />
        </label>
      ))}
      <label className="check">
        <input type="checkbox" name="long" />
        LONG LENGTH + €10 IF APPLICABLE
      </label>
      <button>CREATE MANUAL APPOINTMENT</button>
    </form>
  );
}

function Campaign({
  action,
}: {
  action: (path: string, body: unknown) => Promise<unknown>;
}) {
  const [key] = useState(() => crypto.randomUUID());
  return (
    <details>
      <summary>SEND A NEWSLETTER</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void action("admin/campaign", {
            subject: f.get("subject"),
            text: f.get("text"),
            campaign: key,
            confirmed: true,
          });
        }}
      >
        <label>
          SUBJECT
          <input name="subject" maxLength={150} required />
        </label>
        <label>
          EMAIL CONTENT
          <textarea name="text" maxLength={10000} required />
        </label>
        <label className="check">
          <input type="checkbox" required />I APPROVE THIS EMAIL FOR ALL CURRENT
          VERIFIED SUBSCRIBERS.
        </label>
        <button>QUEUE CAMPAIGN</button>
      </form>
    </details>
  );
}
function Privacy({
  action,
}: {
  action: (path: string, body: unknown) => Promise<unknown>;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const act = f.get("action");
        if (
          act === "delete" &&
          !confirm(
            "Anonymise this customer subject to the approved retention policy?",
          )
        )
          return;
        void action("admin/privacy", {
          email: f.get("email"),
          action: act,
          identity_verified: true,
        });
      }}
    >
      <h2>VERIFIED DATA REQUEST</h2>
      <label>
        EMAIL
        <input type="email" name="email" required />
      </label>
      <label>
        ACTION
        <select name="action">
          <option value="export">EXPORT CUSTOMER DATA</option>
          <option value="delete">ANONYMISE AFTER RETENTION</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" required />I HAVE VERIFIED THE REQUESTER’S
        IDENTITY.
      </label>
      <button>PROCESS REQUEST</button>
    </form>
  );
}

function Calendar({ rows }: { rows: Row[] }) {
  const [day, setDay] = useState(
      new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" }),
    ),
    [view, setView] = useState("week");
  const count = view === "day" ? 1 : view === "week" ? 7 : 31;
  const base = new Date(`${day}T12:00:00Z`);
  return (
    <section>
      <h2>APPOINTMENT CALENDAR · EUROPE/DUBLIN</h2>
      <div className="field-row">
        <label>
          START DATE
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        <label>
          VIEW
          <select value={view} onChange={(e) => setView(e.target.value)}>
            <option value="day">DAILY</option>
            <option value="week">WEEKLY</option>
            <option value="month">MONTHLY</option>
          </select>
        </label>
      </div>
      <div className="calendar-grid">
        {Array.from({ length: count }, (_, i) => {
          const d = new Date(base);
          d.setUTCDate(d.getUTCDate() + i);
          const date = d.toISOString().slice(0, 10);
          const items = rows.filter(
            (r) =>
              new Date(String(r.starts_at)).toLocaleDateString("en-CA", {
                timeZone: "Europe/Dublin",
              }) === date &&
              ["held", "confirmed", "completed"].includes(String(r.status)),
          );
          return (
            <div className="calendar-day" key={date}>
              <h3>
                {d.toLocaleDateString("en-IE", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                })}
              </h3>
              {items.length ? (
                items.map((r) => (
                  <p key={String(r.id)}>
                    {new Date(String(r.starts_at)).toLocaleTimeString("en-IE", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Europe/Dublin",
                    })}
                    <br />
                    {String(r.service_id)}
                    <br />
                    {String(r.status).toUpperCase()}
                  </p>
                ))
              ) : (
                <p>NO APPOINTMENTS</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function RecordFields({
  value,
  change,
  data,
}: {
  value: string;
  change: (v: string) => void;
  data: Record<string, Row[]>;
}) {
  let record: Row;
  try {
    record = JSON.parse(value);
  } catch {
    return (
      <textarea
        className="admin-editor"
        aria-label="Record fields"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    );
  }
  return (
    <div>
      {Object.entries(record).map(([key, v]) => {
        if (
          ["created_at", "updated_at", "options", "variants", "id"].includes(
            key,
          )
        )
          return null;
        const set = (next: unknown) =>
          change(JSON.stringify({ ...record, [key]: next }, null, 2));
        if (["product_id", "service_id"].includes(key))
          return (
            <label key={key}>
              {key === "product_id" ? "PRODUCT" : "SERVICE"}
              <select
                aria-label={key === "product_id" ? "PRODUCT" : "SERVICE"}
                value={String(v || "")}
                required
                onChange={(e) => set(e.target.value)}
              >
                <option value="">SELECT…</option>
                {(
                  data[key === "product_id" ? "products" : "services"] || []
                ).map((r) => (
                  <option key={String(r.id)} value={String(r.id)}>
                    {String(r.name)}
                    {key === "service_id"
                      ? r.extensions
                        ? " · EXTENSIONS"
                        : " · NO EXTENSIONS"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
          );
        if (typeof v === "boolean")
          return (
            <label className="check" key={key}>
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => set(e.target.checked)}
              />
              {key === "active"
                ? "PUBLISHED / AVAILABLE"
                : key.replaceAll("_", " ").toUpperCase()}
            </label>
          );
        if (v !== null && typeof v === "object")
          return (
            <label key={key}>
              {key.toUpperCase()} · JSON SETTINGS
              <textarea
                defaultValue={JSON.stringify(v, null, 2)}
                onBlur={(e) => {
                  try {
                    set(JSON.parse(e.target.value));
                  } catch {
                    e.target.setCustomValidity("Enter valid JSON");
                    e.target.reportValidity();
                  }
                }}
              />
            </label>
          );
        const numeric =
          typeof v === "number" ||
          [
            "stock",
            "price_cents",
            "sale_price_cents",
            "duration_minutes",
            "surcharge_cents",
          ].includes(key);
        return (
          <label key={key}>
            {key
              .replaceAll("_cents", " (€)")
              .replaceAll("_", " ")
              .toUpperCase()}
            <input
              type={
                numeric
                  ? "number"
                  : ["opens", "closes"].includes(key)
                    ? "time"
                    : ["image_url", "back_image_url"].includes(key)
                      ? "url"
                      : "text"
              }
              step={key.endsWith("_cents") ? "0.01" : numeric ? "1" : undefined}
              min={numeric ? 0 : undefined}
              value={
                v === null
                  ? ""
                  : key.endsWith("_cents")
                    ? Number(v) / 100
                    : String(v)
              }
              onChange={(e) =>
                set(
                  e.target.value === ""
                    ? null
                    : numeric
                      ? key.endsWith("_cents")
                        ? Math.round(Number(e.target.value) * 100)
                        : Number(e.target.value)
                      : e.target.value,
                )
              }
            />
          </label>
        );
      })}
    </div>
  );
}

function ProductPhoto({
  edit,
  change,
  message,
  uploadingChanged,
}: {
  edit: string;
  change: React.Dispatch<React.SetStateAction<string>>;
  message: (v: string) => void;
  uploadingChanged: (v: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [photoSide, setPhotoSide] = useState("image_url");
  const product = JSON.parse(edit) as Row;
  return (
    <div className="admin-photo">
      <label>PHOTO POSITION<select value={photoSide} onChange={(e) => setPhotoSide(e.target.value)} disabled={uploading}><option value="image_url">1 · FRONT</option><option value="back_image_url">2 · BACK</option></select></label>
      <label>
        PRODUCT PHOTOGRAPH
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={uploading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (
              file.size > 5 * 1024 * 1024 ||
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            ) {
              message("Choose a JPG, PNG or WebP photograph up to 5 MB.");
              return;
            }
            setUploading(true);
            uploadingChanged(true);
            try {
              const extension =
                file.type === "image/png"
                  ? "png"
                  : file.type === "image/webp"
                    ? "webp"
                    : "jpg";
              const upload = await api("admin/upload", {
                filename: `photo.${extension}`,
              });
              const result = await fetch(upload.signedUrl, {
                method: "PUT",
                headers: { "Content-Type": file.type },
                body: file,
              });
              if (!result.ok)
                throw new Error("Photo upload failed. Try again.");
              change((current) =>
                current && JSON.parse(current).id === product.id
                  ? JSON.stringify(
                      { ...JSON.parse(current), [photoSide]: upload.publicUrl },
                      null,
                      2,
                    )
                  : current,
              );
              message(
                "Photo attached. Save the product to publish the change.",
              );
            } catch (error) {
              message((error as Error).message);
            } finally {
              setUploading(false);
              uploadingChanged(false);
            }
          }}
        />
      </label>
      {uploading && <p role="status">UPLOADING PHOTO…</p>}
      {typeof product.image_url === "string" && (
        <p>PHOTO ATTACHED · SAVE RECORD TO APPLY</p>
      )}
    </div>
  );
}
function RecordSummary({
  tab,
  row,
  data,
}: {
  tab: string;
  row: Row;
  data: Record<string, Row[]>;
}) {
  if (tab === "products")
    return (
      <>
        <p>
          {eur(Number(row.sale_price_cents ?? row.price_cents))}{" "}
          {row.sale_price_cents != null && (
            <del>{eur(Number(row.price_cents))}</del>
          )}{" "}
          · {row.active ? "PUBLISHED" : "HIDDEN"}
        </p>
        <p>{String(row.description || "")}</p>
        <p>{row.image_url ? "PHOTO ADDED" : "PHOTO REQUIRED"}</p>
      </>
    );
  if (tab === "product_variants")
    return (
      <>
        <p>
          {String(
            data.products.find((p) => p.id === row.product_id)?.name ||
              row.product_id,
          )}
        </p>
        <p>
          {[row.colour, row.length].filter(Boolean).join(" · ") ||
            "STANDARD VARIANT"}{" "}
          · {String(row.stock)} IN STOCK · {row.active ? "AVAILABLE" : "HIDDEN"}
        </p>
      </>
    );
  if (tab === "services")
    return (
      <>
        <p>
          {String(row.category)} ·{" "}
          {row.extensions ? "WITH EXTENSIONS" : "WITHOUT EXTENSIONS"}
        </p>
        <p>
          {row.price_cents == null
            ? "PRICE REQUIRED"
            : eur(Number(row.price_cents))}{" "}
          ·{" "}
          {row.duration_minutes
            ? `${row.duration_minutes} MINUTES`
            : "DURATION REQUIRED"}{" "}
          · {row.active ? "PUBLISHED" : "HIDDEN"}
        </p>
      </>
    );
  if (tab === "appointments") {
    const r = data.appointment_reservations.find(
        (r) => r.id === row.reservation_id,
      ),
      customer = r?.customer as Row | undefined;
    return (
      <>
        <p>
          {String(customer?.name || "")} · {String(row.status).toUpperCase()}
        </p>
        <p>
          {String(
            data.services.find((s) => s.id === r?.service_id)?.name ||
              r?.service_id ||
              "",
          )}
        </p>
        <p>
          {r?.starts_at
            ? new Date(String(r.starts_at)).toLocaleString("en-IE", {
                timeZone: "Europe/Dublin",
              })
            : ""}{" "}
          · DUBLIN
        </p>
        <p>{String(customer?.email || "")}</p>
      </>
    );
  }
  if (tab === "business_hours")
    return (
      <p>
        {
          [
            "SUNDAY",
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
          ][Number(row.weekday)]
        }{" "}
        · {String(row.opens)}–{String(row.closes)} · DUBLIN
      </p>
    );
  if (tab === "blocked_dates")
    return (
      <p>
        {String(row.reason)} ·{" "}
        {new Date(String(row.starts_at)).toLocaleString("en-IE", {
          timeZone: "Europe/Dublin",
        })}{" "}
        —{" "}
        {new Date(String(row.ends_at)).toLocaleString("en-IE", {
          timeZone: "Europe/Dublin",
        })}
      </p>
    );
  return (
    <pre style={{ whiteSpace: "pre-wrap", maxWidth: 600, fontSize: 11 }}>
      {JSON.stringify(row, null, 2)}
    </pre>
  );
}
