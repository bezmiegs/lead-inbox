import { createClient } from "@supabase/supabase-js";

// Server-only client. The service role key never reaches the browser:
// it is only imported from API routes.
let client;

export function db() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL vai SUPABASE_SERVICE_ROLE_KEY nav iestatīts");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
