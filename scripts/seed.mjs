import { writeFileSync } from "node:fs";
import {
  initialServices,
  initialProducts,
  policies,
} from "../src/lib/catalogue.ts";
const q = (v) =>
  v === null
    ? "null"
    : typeof v === "string"
      ? `'${v.replaceAll("'", "''")}'`
      : String(v);
let sql =
  "-- Confirmed owner-supplied catalogue. No stock, variants, durations or hours are invented.\n";
for (const p of initialProducts)
  sql += `insert into public.products(id,slug,name,description,price_cents,sale_price_cents,active) values(${[p.id, p.slug, p.name, p.description, p.price_cents, p.sale_price_cents, p.active].map(q).join(",")}) on conflict(id) do nothing;\n`;
for (const [sort, s] of initialServices.entries())
  sql += `insert into public.services(id,name,category,extensions,price_cents,duration_minutes,length_option,active,sort_order) values(${[s.id, s.name, s.category, s.extensions, s.price_cents, null, s.length_option, true, sort].map(q).join(",")}) on conflict(id) do nothing;\n`;
for (const s of initialServices.filter((s) => s.length_option))
  sql += `insert into public.service_options(service_id,name,surcharge_cents) values(${q(s.id)},'long_length',1000) on conflict(service_id,name) do nothing;\n`;
sql += `update public.business_settings set value=value || jsonb_build_object('content',${q(JSON.stringify(policies))}::jsonb) where key='policies';\n`;
writeFileSync("supabase/seed.sql", sql);
