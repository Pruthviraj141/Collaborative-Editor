import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const capturesDir = path.resolve(__dirname, "../public/captures");
fs.mkdirSync(capturesDir, { recursive: true });

const targetUrl = process.env.WRITERFLOW_URL || "https://writerflow.pruthvi141.workers.dev";

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  let docId = null;

  try {
    await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 30000 });
    await page.getByRole("button", { name: /Create account/i }).click();
    const uname = `wfdemo${Date.now().toString().slice(-6)}`;
    await page.locator('input[name="username"]').fill(uname);
    await page.locator('input[name="password"]').fill("DemoPass!2026");
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByRole("button", { name: /New document/i }).click({ timeout: 25000 });
    await page.waitForURL(/\/documents\//, { timeout: 20000 });
    docId = page.url().split("/documents/")[1].split(/[?#]/)[0];

    // Write clean realistic architecture notes
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Realtime Collaboration Architecture");
    await page.keyboard.press("Enter");
    await page.keyboard.type(
      "Yjs CRDT updates stream over WebSockets to a single SQLite Durable Object room while LiveKit handles low-latency team voice."
    );
    await page.keyboard.press("Enter");
    await page.keyboard.type("/diagram");
    await page.keyboard.press("Enter");

    await page.waitForSelector(".diagram-workspace", { timeout: 15000 });
    await page.waitForTimeout(400);

    // Draw clean system diagram via Smart Pen / Shapes
    await page.locator('button[aria-label*="Rectangle"]').click();
    const box = await page.locator(".diagram-stage").boundingBox();
    if (box) {
      await page.mouse.move(box.x + 240, box.y + 240);
      await page.mouse.down();
      await page.mouse.move(box.x + 420, box.y + 330, { steps: 5 });
      await page.mouse.up();

      await page.locator('button[aria-label*="Ellipse"]').click();
      await page.mouse.move(box.x + 620, box.y + 240);
      await page.mouse.down();
      await page.mouse.move(box.x + 810, box.y + 330, { steps: 5 });
      await page.mouse.up();

      await page.locator('button[aria-label*="Connector arrow"]').click();
      await page.mouse.move(box.x + 415, box.y + 285);
      await page.mouse.down();
      await page.mouse.move(box.x + 630, box.y + 285, { steps: 5 });
      await page.mouse.up();
    }

    await page.locator('button[aria-label*="Select"]').click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(capturesDir, "diagram-light.png") });

    // Switch diagram canvas to dark theme and capture
    await page.locator('button[aria-label*="Switch canvas to"]').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(capturesDir, "diagram-dark.png") });

    // Return to writing editor and capture clean document view
    await page.locator('button[title="Back to document"], button[aria-label="Back to document"]').first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(capturesDir, "writing-live.png") });

    console.log("Captured live UI screenshots into", capturesDir);
  } finally {
    if (docId) {
      await page
        .evaluate(async (id) => {
          const k = Object.keys(localStorage).find((x) => x.includes("auth-token"));
          const token = k ? JSON.parse(localStorage.getItem(k) || "{}")?.access_token : "";
          if (token) {
            await fetch(`/api/documents/${id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` }
            });
          }
        }, docId)
        .catch(() => {});
    }
    await browser.close();
  }
}

run().catch((err) => {
  console.warn("Live capture warning (continuing with built-in UI scenes):", err);
  process.exit(0);
});

