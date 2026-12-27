import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const capturesDir = path.resolve(__dirname, "../public/captures");
const srcDir = path.resolve(__dirname, "../src");
fs.mkdirSync(capturesDir, { recursive: true });

const targetUrl = process.env.WRITERFLOW_URL || "https://writerflow.pruthvi141.workers.dev";

async function run() {
  const browser = await chromium.launch({ headless: true });
  const tmpA = fs.mkdtempSync(path.join(os.tmpdir(), "wf-rec-a-"));
  const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "wf-rec-b-"));

  let setupA;
  let setupB;
  let recA;
  let recB;
  let docId = null;

  try {
    // 1. Pre-authenticate Owner ("Aarav") + generate editable share link + pre-join Guest ("Diya")
    setupA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const sPageA = await setupA.newPage();
    await sPageA.goto(targetUrl, { waitUntil: "networkidle", timeout: 30000 });
    await sPageA.getByRole("button", { name: /Create account/i }).click();
    await sPageA.locator('input[name="username"]').fill(`wfdemo${Date.now().toString().slice(-6)}`);
    await sPageA.locator('input[name="password"]').fill("DemoPass!2026");
    await sPageA.getByRole("button", { name: /Continue/i }).click();
    await sPageA.getByRole("button", { name: /New document/i }).click({ timeout: 25000 });
    await sPageA.waitForURL(/\/documents\//, { timeout: 20000 });
    const docUrl = sPageA.url();
    docId = docUrl.split("/documents/")[1].split(/[?#]/)[0];

    await sPageA.getByRole("button", { name: "Share" }).click();
    await sPageA.locator('select[aria-label="Anyone with the link role"]').selectOption("editor");
    const genBtn = sPageA.locator(".share-generate");
    if (await genBtn.isVisible().catch(() => false)) {
      await genBtn.click();
    }
    const shareUrl = await sPageA.locator('input[aria-label="Shareable link"]').inputValue({ timeout: 15000 });
    await sPageA.locator('button[aria-label="Close share dialog"]').click();

    setupB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const sPageB = await setupB.newPage();
    await sPageB.goto(shareUrl, { waitUntil: "networkidle", timeout: 30000 });
    await sPageB.locator('input[name="displayName"]').fill("Diya");
    await sPageB.getByRole("button", { name: /Join document/i }).click();
    await sPageB.waitForSelector(".ProseMirror", { timeout: 20000 });
    await sPageB.waitForTimeout(800);

    const stateA = await setupA.storageState();
    const stateB = await setupB.storageState();
    await setupB.close();
    await setupA.close();
    setupA = undefined;
    setupB = undefined;

    // 2. Open two fresh recording contexts directly inside the active workspace
    recA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      storageState: stateA,
      recordVideo: { dir: tmpA, size: { width: 1280, height: 800 } }
    });
    recB = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      storageState: stateB,
      recordVideo: { dir: tmpB, size: { width: 1280, height: 800 } }
    });

    const t0 = Date.now();
    const pageA = await recA.newPage();
    const pageB = await recB.newPage();
    await Promise.all([
      pageA.goto(docUrl, { waitUntil: "networkidle", timeout: 30000 }),
      pageB.goto(shareUrl, { waitUntil: "networkidle", timeout: 30000 })
    ]);
    await Promise.all([
      pageA.waitForSelector(".ProseMirror", { timeout: 20000 }),
      pageB.waitForSelector(".ProseMirror", { timeout: 20000 })
    ]);
    await pageA.waitForTimeout(700);
    const collabStartSec = (Date.now() - t0) / 1000;

    // Beat A: Live 2-user collaborative typing (User A writes, User B sees cursor + replies)
    await pageA.locator(".ProseMirror").click();
    await pageA.keyboard.type("Realtime Collaboration Spec", { delay: 32 });
    await pageA.keyboard.press("Enter");
    await pageA.keyboard.type("Owner & guest edit the exact same doc with zero login wall.", { delay: 22 });
    await pageA.waitForTimeout(450);

    await pageB.locator(".ProseMirror").click();
    await pageB.keyboard.press("End");
    await pageB.keyboard.press("Enter");
    await pageB.keyboard.type("Diya joined via 1 link — cursors & voice stay synced live!", { delay: 24 });
    await pageA.waitForTimeout(550);

    // Beat B: Insert diagram & open Diagram Workspace on BOTH screens simultaneously
    await pageA.locator(".ProseMirror").click();
    await pageA.keyboard.press("Enter");
    await pageA.keyboard.type("/diagram", { delay: 30 });
    await pageA.keyboard.press("Enter");
    await pageA.waitForSelector(".diagram-workspace", { timeout: 15000 });
    await pageB.getByRole("button", { name: /Edit diagram|Open diagram editor/i }).first().click({ timeout: 12000 });
    await pageB.waitForSelector(".diagram-workspace", { timeout: 15000 });
    await pageA.waitForTimeout(500);

    const diagramStartSec = (Date.now() - t0) / 1000;

    // Beat C: Smart Pen draws rectangle, triangle, and connects them -> live on BOTH canvases!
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
      await pageA.waitForSelector(".diagram-node-shell.shape-rectangle", { timeout: 8000 });

      const tx = box.x + 560;
      const ty = box.y + 175;
      await pageA.mouse.move(tx + 75, ty);
      await pageA.mouse.down();
      await pageA.mouse.move(tx + 150, ty + 115, { steps: 8 });
      await pageA.mouse.move(tx, ty + 115, { steps: 8 });
      await pageA.mouse.move(tx + 75, ty, { steps: 8 });
      await pageA.mouse.up();
      await pageA.waitForSelector(".diagram-node-shell.shape-triangle", { timeout: 8000 });

      await pageA.locator('button[aria-label*="Connector arrow"]').click();
      await pageA.mouse.move(rx + 175, ry + 55);
      await pageA.mouse.down();
      await pageA.mouse.move(tx + 75, ty + 60, { steps: 10 });
      await pageA.mouse.up();
      await pageA.waitForTimeout(700);

      // Independent diagram theme toggle on User A while User B keeps light theme
      await pageA.locator('button[aria-label*="Switch canvas to"]').click();
      await pageA.waitForTimeout(900);
    }

    const vidA = pageA.video();
    const vidB = pageB.video();

    // Cleanup throwaway doc cleanly before closing contexts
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
      execFileSync("ffmpeg", ["-y", "-i", vidAPath, "-r", "60", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", outA]);
      execFileSync("ffmpeg", ["-y", "-i", vidBPath, "-r", "60", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", outB]);
      fs.writeFileSync(
        path.join(srcDir, "captures-meta.json"),
        JSON.stringify(
          {
            available: true,
            collabStartSec: Number(collabStartSec.toFixed(2)),
            diagramStartSec: Number(diagramStartSec.toFixed(2))
          },
          null,
          2
        )
      );
      console.log("Recorded dual-user 60fps collaboration videos:", { collabStartSec, diagramStartSec });
    }
  } finally {
    if (setupB) await setupB.close().catch(() => {});
    if (setupA) await setupA.close().catch(() => {});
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
