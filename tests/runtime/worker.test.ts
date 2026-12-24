import { test, expect } from "vitest";
import { exports } from "cloudflare:workers";
test("health runs inside Cloudflare runtime", async () => {
  const r = await exports.default.fetch(new Request("http://localhost/api/health"));
  expect(await r.json()).toMatchObject({ runtime: "workerd", status: "ok" });
});
