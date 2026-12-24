import { createClient } from "@supabase/supabase-js";
export function createBrowserDatabase(url: string, key: string) {
  return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
}
