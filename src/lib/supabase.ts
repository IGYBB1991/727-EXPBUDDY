import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

export type Db = SupabaseClient<Database>;

// One shared client for the whole app. It only ever uses the public anon key;
// Row Level Security in the database decides what each user can see.
// Null when the env variables are missing, so the app can explain what to set.
export const supabase: Db | null = supabaseEnv
  ? createClient<Database>(supabaseEnv.url, supabaseEnv.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

// For hooks that only run once the app knows Supabase is configured.
export function db(): Db {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}
