import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const { chromium } = await import("playwright").catch(() => import("@playwright/test"));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const capturesDir = path.resolve(__dirname, "../public/captures");
const srcDir = path.resolve(__dirname, "../src");
fs.mkdirSync(capturesDir, { recursive: true });

const targetUrl = process.env.WRITERFLOW_URL || "https://writerflow.pruthvi141.workers.dev";

async function run() {
  const launchOpts = { headless: true };
  if (!process.env.CI && fs.existsSync("/usr/bin/google-chrome")) {
    launchOpts.executablePath = "/usr/bin/google-chrome";
  }
  const browser = await chromium.launch(launchOpts);
  const tmpA = fs.mkdtempSync(path.join(os.tmpdir(), "wf-rec-a-"));
  const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "wf-rec-b-"));

  let recA;
  let recB;
  let docId = null;

  try {
    // Record directly from clean workspace contexts (trimBefore skips account/link setup seamlessly)
    recA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      recordVideo: { dir: tmpA, size: { width: 1280, height: 800 } }
    });
    const tA0 = Date.now();
    const pageA = await recA.newPage();

    await pageA.goto(targetUrl, { waitUntil: "networkidle", timeout: 30000 });
    await pageA.getByRole("button", { name: /Create account/i }).click();
    await pageA.locator('input[name="username"]').fill(`wfdemo${Date.now().toString().slice(-6)}`);
    await pageA.locator('input[name="password"]').fill("DemoPass!2026");
    await pageA.getByRole("button", { name: /Continue/i }).click();
    await pageA.getByRole("button", { name: /New document/i }).click({ timeout: 25000 });
    await pageA.waitForURL(/\/documents\//, { timeout: 20000 });
    const docUrl = pageA.url();
    docId = docUrl.split("/documents/")[1].split(/[?#]/)[0];

    await pageA.getByRole("button", { name: "Share" }).click();
    await pageA.locator('select[aria-label="Anyone with the link role"]').selectOption("editor");
    const genBtn = pageA.locator(".share-generate");
    if (await genBtn.isVisible().catch(() => false)) {
      await genBtn.click();
    }
    const shareUrl = await pageA.locator('input[aria-label="Shareable link"]').inputValue({ timeout: 15000 });
    await pageA.locator('button[aria-label="Close share dialog"]').click();

    // Open Guest browser B with zero login and join via /s/:token
    recB = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      recordVideo: { dir: tmpB, size: { width: 1280, height: 800 } }
    });
    const tB0 = Date.now();
    const pageB = await recB.newPage();
    await pageB.goto(shareUrl, { waitUntil: "networkidle", timeout: 30000 });
    await pageB.locator('input[name="displayName"]').fill("Diya");
    await pageB.getByRole("button", { name: /Join document/i }).click();
    await Promise.all([
      pageA.waitForSelector(".ProseMirror", { timeout: 20000 }),
      pageB.waitForSelector(".ProseMirror", { timeout: 20000 })
    ]);
    await pageA.waitForTimeout(800);

    // Synced beat offsets into video A and video B
    const collabStartSecA = (Date.now() - tA0) / 1000;
    const collabStartSecB = (Date.now() - tB0) / 1000;

    // Beat 1: Live 2-user collaborative writing & cursor sync
    await pageA.locator(".ProseMirror").click();
    await pageA.keyboard.type("Realtime Collaboration Spec", { delay: 32 });
    await pageA.keyboard.press("Enter");
    await pageA.keyboard.type("Owner & guest edit the same document live — zero login wall.", { delay: 20 });
    await pageA.waitForTimeout(500);

    await pageB.locator(".ProseMirror").click();
    await pageB.keyboard.press("End");
    await pageB.keyboard.press("Enter");
    await pageB.keyboard.type("Diya joined in 1 click — cursors & voice stay synced!", { delay: 22 });
    await pageA.waitForTimeout(600);

    // Beat 2: Insert /diagram and open Diagram Workspace on BOTH screens
    await pageA.locator(".ProseMirror").click();
    await pageA.keyboard.press("Enter");
    await pageA.keyboard.type("/diagram", { delay: 30 });
    await pageA.keyboard.press("Enter");
    await pageA.waitForSelector(".diagram-workspace", { timeout: 15000 });
    await pageB.getByRole("button", { name: /Edit diagram|Open diagram editor/i }).first().click({ timeout: 15000 });
    await pageB.waitForSelector(".diagram-workspace", { timeout: 15000 });
    await pageA.waitForTimeout(500);

    const diagramStartSecA = (Date.now() - tA0) / 1000;
    const diagramStartSecB = (Date.now() - tB0) / 1000;

    // Beat 3: Smart Pen draws rectangle, triangle, and connects arrow -> live on BOTH canvases!
    await pageA.locator('button[aria-label*="Freehand draw"]').click();
    await pageA.getByRole("button", { name: "Smart Pen" }).click();
    const box = await pageA.locator(".diagram-stage").boundingBox();
    if (box) {
      const rx = box.x + 220;
      const ry = box.y + 180;
      await pageA.mouse.move(rx, ry);
      await pageA.mouse.down();
      await pageA.mouse.move(rx + 180, ry, { steps: 8 });
      await pageA.mouse.move(rx + 180, ry + 110, { steps: 8 });
      await pageA.mouse.move(rx, ry + 110, { steps: 8 });
      await pageA.mouse.move(rx, ry, { steps: 8 });
      await pageA.mouse.up();
      await pageA.waitForSelector(".diagram-node-shell.shape-rectangle", { timeout: 10000 });

      const tx = box.x + 560;
      const ty = box.y + 175;
      await pageA.mouse.move(tx + 75, ty);
      await pageA.mouse.down();
      await pageA.mouse.move(tx + 150, ty + 115, { steps: 8 });
      await pageA.mouse.move(tx, ty + 115, { steps: 8 });
      await pageA.mouse.move(tx + 75, ty, { steps: 8 });
      await pageA.mouse.up();
      await pageA.waitForSelector(".diagram-node-shell.shape-triangle", { timeout: 10000 });

      await pageA.locator('button[aria-label*="Connector arrow"]').click();
      await pageA.mouse.move(rx + 175, ry + 55);
      await pageA.mouse.down();
      await pageA.mouse.move(tx + 75, ty + 60, { steps: 10 });
      await pageA.mouse.up();
      await pageA.waitForTimeout(700);

      // Independent diagram theme toggle on User A while User B keeps light theme
      await pageA.locator('button[aria-label*="Switch canvas to"]').click();
      await pageA.waitForTimeout(1000);
    }

    const vidA = pageA.video();
    const vidB = pageB.video();

    // Cleanup throwaway doc cleanly before closing
    await pageA.locator('button[title="Back to document"], button[aria-label="Back to document"]').first().click();
    await pageA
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

    await recB.close();
    await recA.close();
    recA = undefined;
    recB = undefined;

    const vidAPath = vidA ? await vidA.path() : null;
    const vidBPath = vidB ? await vidB.path() : null;

    if (vidAPath && vidBPath) {
      const outA = path.join(capturesDir, "user-a.mp4");
      const outB = path.join(capturesDir, "user-b.mp4");
      // Trim each video cleanly so both user-a.mp4 and user-b.mp4 are aligned from t=0 at collabStart!
      const trimA = Math.max(0, collabStartSecA).toFixed(2);
      const trimB = Math.max(0, collabStartSecB).toFixed(2);
      const diagOffset = Math.max(1, ((diagramStartSecA - collabStartSecA) + (diagramStartSecB - collabStartSecB)) / 2);

      execFileSync("ffmpeg", ["-y", "-ss", trimA, "-i", vidAPath, "-r", "60", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", outA]);
      execFileSync("ffmpeg", ["-y", "-ss", trimB, "-i", vidBPath, "-r", "60", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", outB]);

      fs.writeFileSync(
        path.join(srcDir, "captures-meta.json"),
        JSON.stringify(
          {
            available: true,
            collabStartSec: 0,
            diagramStartSec: Number(diagOffset.toFixed(2))
          },
          null,
          2
        )
      );
      console.log("Recorded synced dual-user 60fps collaboration videos! diagramStartSec:", diagOffset.toFixed(2));
    }
  } finally {
    if (recB) await recB.close().catch(() => {});
    if (recA) await recA.close().catch(() => {});
    await browser.close();
    fs.rmSync(tmpA, { recursive: true, force: true });
    fs.rmSync(tmpB, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.warn("Dual capture failed, keeping fallback UI mode:", err);
  process.exit(0);
});
