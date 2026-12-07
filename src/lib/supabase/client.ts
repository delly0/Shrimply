import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Both values are public by design: the publishable key only identifies the project.
// What each person can see is decided by row-level security in the database.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** When these aren't set (local dev, tests) the app runs on-device with no sign-in. */
export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  client ??= createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}
