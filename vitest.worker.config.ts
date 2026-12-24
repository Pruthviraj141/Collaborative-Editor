import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "wrangler.jsonc" } })],
  test: { testTimeout: 15000, include: ["tests/runtime/*.test.ts"] }
});
