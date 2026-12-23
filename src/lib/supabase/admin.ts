import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only client with the secret key. Used for money movements, which go
 * through database functions that only the server may call. Never import this
 * from a Client Component.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Server is missing SUPABASE_SECRET_KEY");
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
