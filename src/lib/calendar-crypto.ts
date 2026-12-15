import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
export function encryptToken(value: string) {
  const key = Buffer.from(
    process.env.CALENDAR_TOKEN_ENCRYPTION_KEY || "",
    "hex",
  );
  if (key.length !== 32)
    throw new Error("Calendar encryption is not configured.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}
export function decryptToken(value: string) {
  const key = Buffer.from(
    process.env.CALENDAR_TOKEN_ENCRYPTION_KEY || "",
    "hex",
  );
  if (key.length !== 32)
    throw new Error("Calendar encryption is not configured.");
  const blob = Buffer.from(value, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", key, blob.subarray(0, 12));
  cipher.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([
    cipher.update(blob.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
}
