import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Server-only Supabase client authenticated with the project secret key.
 *
 * Orbit is single-user with no Supabase Auth and no RLS-by-user (there is no
 * `user_id` column anywhere), so this key must never reach the browser — all
 * data access happens through Server Components, Server Actions, or Route
 * Handlers behind the PIN gate.
 */
export function createSupabaseServerClient() {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables."
    );
  }

  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
