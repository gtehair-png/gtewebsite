import { createClient } from "@supabase/supabase-js";
if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY)
  throw new Error("Configure server environment first.");
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
);
const { data: existing, error: readError } = await db.storage.listBuckets();
if (readError) throw readError;
if (!existing.some((b) => b.id === "catalogue")) {
  const { error } = await db.storage.createBucket("catalogue", {
    public: true,
    fileSizeLimit: 5242880,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  });
  if (error) throw error;
}
console.log(
  "Catalogue storage is ready. Uploads are issued only after server administrator verification.",
);
