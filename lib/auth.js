import crypto from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE = "inbox_session";

// The cookie holds an HMAC of the PIN, never the PIN itself.
// Changing INBOX_PIN or SESSION_SECRET logs everyone out.
export function sessionToken() {
  const pin = process.env.INBOX_PIN || "";
  const secret = process.env.SESSION_SECRET || pin;
  return crypto.createHmac("sha256", secret).update(`inbox:${pin}`).digest("hex");
}

export function pinMatches(input) {
  const pin = process.env.INBOX_PIN || "";
  if (!pin) return false;
  const a = Buffer.from(String(input));
  const b = Buffer.from(pin);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function isAuthed() {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (!value || !process.env.INBOX_PIN) return false;
  const expected = sessionToken();
  return value.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}
