import { test, expect } from "@playwright/test";
test("local shell and lazy custom diagram nodes", async ({ page }) => {
  await page.goto("/__diagnostics");
  await expect(
    page.getByRole("heading", { name: "A clearer place to think together." })
  ).toBeVisible();
  await page.getByRole("button", { name: "Check Worker configuration" }).click();
  await expect(page.locator("output")).toContainText("workerd");
  await page.getByRole("button", { name: "Load diagram prototype" }).click();
  await expect(page.locator(".diagram-card")).toHaveCount(2);
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
});
test("two browser canvases receive shared node movement", async ({ browser }) => {
  const context = await browser.newContext();
  const a = await context.newPage(),
    b = await context.newPage();
  const room = `browser-${Date.now()}`;
  for (const p of [a, b]) {
    await p.goto(`http://localhost:5173/__diagnostics?room=${room}`);
    await p.getByRole("button", { name: "Load diagram prototype" }).click();
    await expect(p.locator(".diagram-card")).toHaveCount(2);
  }
  await a.waitForTimeout(800);
  await a.getByRole("button", { name: "Move shared node" }).click();
  await expect(b.locator('.react-flow__node[data-id="a"]')).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 80, 60)"
  );
  await a.getByRole("button", { name: "Check voice SDK bundle" }).click();
  await expect(a.locator("output")).toContainText("LiveKit browser SDK: true");
  await context.close();
});
