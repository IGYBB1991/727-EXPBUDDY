import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { supabaseEnv } from "./env";

// One shared client for the whole app. It only ever uses the public anon key;
// Row Level Security in the database decides what each user can see.
// Null when the env variables are missing, so the app can explain what to set.
export const supabase: SupabaseClient | null = supabaseEnv
  ? createClient(supabaseEnv.url, supabaseEnv.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
