import { readSupabaseEnv } from "./env";

describe("readSupabaseEnv", () => {
  it("returns both values when set", () => {
    expect(
      readSupabaseEnv({ VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_ANON_KEY: " k " }),
    ).toEqual({
      url: "https://x.supabase.co",
      anonKey: "k",
    });
  });
  it("returns null when either is missing", () => {
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(readSupabaseEnv({ VITE_SUPABASE_ANON_KEY: "k", VITE_SUPABASE_URL: "  " })).toBeNull();
  });
});
