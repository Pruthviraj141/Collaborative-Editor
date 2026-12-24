import { test, expect } from "vitest";
import { createBrowserDatabase } from "../src/lib/supabase";
test("Supabase client initializes without network or credentials", () => {
  const client = createBrowserDatabase("https://example.supabase.co", "sb_publishable_dummy");
  expect(client.auth).toBeDefined();
  expect(client.storage).toBeDefined();
});
