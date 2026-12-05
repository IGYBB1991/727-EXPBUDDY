// The two public settings the app needs. Both come from VITE_ variables,
// which Vite puts into the browser bundle, so only public values belong here.
export type SupabaseEnv = { url: string; anonKey: string };

export function readSupabaseEnv(source: Record<string, string | undefined>): SupabaseEnv | null {
  const url = source.VITE_SUPABASE_URL?.trim();
  const anonKey = source.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export const supabaseEnv = readSupabaseEnv(import.meta.env);
