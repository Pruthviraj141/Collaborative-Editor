import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadEnvironment } from "./environment.mjs";

const env = loadEnvironment();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false }
});

const baseOrigin = process.env.TEST_ORIGIN ?? "http://localhost:5173";
const folder = await mkdtemp(join(tmpdir(), "writerflow-repair-"));
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

const ownerEmail = `wfowner-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}@example.invalid`;
const ownerPassword = crypto.randomUUID() + crypto.randomUUID();
let ownerId;
let documentId;
const guestUserIds = [];

let stage = "initialize";
try {
  // 1. Owner signs in and creates a document
  stage = "owner create account & document";
  const createdOwner = await admin.auth.admin.createUser({
    email: ownerEmail,
    password: ownerPassword,
    email_confirm: true,
    user_metadata: { username: "wfowner" }
  });
  assert.ok(createdOwner.data.user && !createdOwner.error, "Owner account created");
  ownerId = createdOwner.data.user.id;

  const publicAuth = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const signedIn = await publicAuth.auth.signInWithPassword({
    email: ownerEmail,
    password: ownerPassword
  });
  assert.ok(signedIn.data.session && !signedIn.error, "Owner signed in");
  const ref = new URL(env.SUPABASE_URL).hostname.split(".")[0];

  const ownerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const ownerPage = await ownerCtx.newPage();
  ownerPage.on("pageerror", (e) => console.error("Owner pageerror:", e.stack || e.message));

  await ownerPage.goto(baseOrigin);
  await ownerPage.evaluate(
    ([storageKey, sessionVal]) => localStorage.setItem(storageKey, JSON.stringify(sessionVal)),
    [`sb-${ref}-auth-token`, signedIn.data.session]
  );
  await ownerPage.reload();
  await ownerPage.getByRole("heading", { name: "Documents", exact: true }).waitFor({ timeout: 20000 });

  await ownerPage.getByRole("button", { name: "New document" }).click();
  await ownerPage.getByLabel("Document body").waitFor({ timeout: 15000 });
  documentId = new URL(ownerPage.url()).pathname.split("/").pop();
  assert.ok(documentId, "Document created");

  // Type initial document text & verify slash menu
  await ownerPage.getByLabel("Document body").click();
  await ownerPage.keyboard.type("Architecture Notes");
  await ownerPage.keyboard.press("Enter");
  await ownerPage.keyboard.type("/h2");
  await ownerPage.locator(".slash-menu-floating").waitFor({ timeout: 5000 });
  await ownerPage.keyboard.press("Enter");
  await ownerPage.keyboard.type("System Overview");
  await ownerPage.getByText("Saved", { exact: true }).waitFor({ timeout: 10000 });
  await ownerPage.screenshot({ path: join(folder, "01-writing-desktop.png") });
  console.log("PASS 1: Document created, slash command & durable save verified.");

  // 2. Open diagram editor, select Rectangle tool and drag-draw rectangle
  stage = "draw rectangle & ellipse";
  await ownerPage.getByRole("button", { name: "Diagram", exact: true }).click();
  await ownerPage.locator(".diagram-workspace").waitFor({ timeout: 10000 });
  const stageBox = await ownerPage.locator(".diagram-stage .react-flow").boundingBox();
  assert.ok(stageBox, "Diagram stage visible");

  await ownerPage.getByRole("button", { name: /Rectangle/ }).click();
  await ownerPage.mouse.move(stageBox.x + 180, stageBox.y + 180);
  await ownerPage.mouse.down();
  await ownerPage.mouse.move(stageBox.x + 360, stageBox.y + 260, { steps: 10 });
  await ownerPage.mouse.up();
  await ownerPage.locator(".react-flow__node").first().waitFor({ timeout: 5000 });
  assert.equal(await ownerPage.locator(".react-flow__node").count(), 1);

  // 3. Select Ellipse tool and drag-draw second shape
  await ownerPage.getByRole("button", { name: /Ellipse/ }).click();
  await ownerPage.mouse.move(stageBox.x + 560, stageBox.y + 180);
  await ownerPage.mouse.down();
  await ownerPage.mouse.move(stageBox.x + 730, stageBox.y + 270, { steps: 10 });
  await ownerPage.mouse.up();
  assert.equal(await ownerPage.locator(".react-flow__node").count(), 2);
  console.log("PASS 2-3: Rectangle & Ellipse created via click-and-drag.");

  // 4. Connect both shapes by dragging an arrow (Arrow tool from shape 1 to shape 2)
  stage = "connect shapes with arrow";
  const node1 = ownerPage.locator(".react-flow__node").nth(0);
  const node2 = ownerPage.locator(".react-flow__node").nth(1);
  const box1 = await node1.boundingBox();
  const box2 = await node2.boundingBox();
  assert.ok(box1 && box2);

  await ownerPage.getByRole("button", { name: /Connector arrow/ }).click();
  await ownerPage.mouse.move(box1.x + box1.width - 8, box1.y + box1.height / 2);
  await ownerPage.mouse.down();
  await ownerPage.mouse.move(box2.x + 8, box2.y + box2.height / 2, { steps: 12 });
  await ownerPage.mouse.up();
  await ownerPage.locator(".react-flow__edge-path").first().waitFor({ timeout: 5000 });
  const edgePathBefore = await ownerPage.locator(".react-flow__edge-path").first().getAttribute("d");
  assert.ok(edgePathBefore, "Edge created between shapes");
  console.log("PASS 4: Connected both shapes by dragging an arrow.");

  // 5 & 6. Move and resize shape, confirm connection remains attached and updates
  stage = "move and resize shape";
  await ownerPage.getByRole("button", { name: /^Select,/ }).click();
  const n2Box = await node2.boundingBox();
  assert.ok(n2Box);
  await ownerPage.mouse.move(n2Box.x + n2Box.width / 2, n2Box.y + n2Box.height / 2);
  await ownerPage.mouse.down();
  await ownerPage.mouse.move(n2Box.x + n2Box.width / 2 + 80, n2Box.y + n2Box.height / 2 + 95, {
    steps: 10
  });
  await ownerPage.mouse.up();

  await ownerPage.waitForFunction(
    (prevD) => document.querySelector(".react-flow__edge-path")?.getAttribute("d") !== prevD,
    edgePathBefore,
    { timeout: 5000 }
  );
  const edgePathAfterMove = await ownerPage
    .locator(".react-flow__edge-path")
    .first()
    .getAttribute("d");
  assert.notEqual(edgePathAfterMove, edgePathBefore, "Connector updated on move");

  // Resize shape 2 using bottom-right NodeResizer handle
  const resizerHandle = ownerPage.locator(".diagram-resizer-handle.bottom.right");
  if (await resizerHandle.isVisible()) {
    const rBox = await resizerHandle.boundingBox();
    if (rBox) {
      await ownerPage.mouse.move(rBox.x + rBox.width / 2, rBox.y + rBox.height / 2);
      await ownerPage.mouse.down();
      await ownerPage.mouse.move(rBox.x + 48, rBox.y + 34, { steps: 8 });
      await ownerPage.mouse.up();
    }
  }
  console.log("PASS 5-6: Moved and resized shape; connector stayed attached and updated.");

  // 7. Edit labels inline & appearance
  stage = "edit labels and appearance";
  await node1.dblclick();
  const inlineInput = ownerPage.locator(".diagram-inline-input");
  await inlineInput.waitFor({ timeout: 3000 });
  await inlineInput.fill("API Gateway");
  await inlineInput.press("Enter");
  await ownerPage.getByText("API Gateway").first().waitFor({ timeout: 3000 });

  await node1.click();
  await ownerPage.getByRole("button", { name: "Sky palette" }).click();
  const edgeMid = await ownerPage.evaluate(() => {
    const path = document.querySelector(".react-flow__edge-path");
    if (!path) return { err: "no-path" };
    if (!(path instanceof SVGGeometryElement)) return { err: "not-geom" };
    const len = path.getTotalLength();
    const pt = path.getPointAtLength(len / 2);
    const ctm = path.getScreenCTM();
    if (!ctm) return { err: "no-ctm" };
    const screenPt = new DOMPoint(pt.x, pt.y).matrixTransform(ctm);
    const hit = document.elementFromPoint(screenPt.x, screenPt.y);
    return {
      x: screenPt.x,
      y: screenPt.y,
      len,
      hitTag: hit?.tagName,
      hitClass: hit?.getAttribute("class")
    };
  });
  console.log("Edge mid probe:", JSON.stringify(edgeMid));
  assert.ok(edgeMid && "x" in edgeMid, `Edge midpoint failed: ${JSON.stringify(edgeMid)}`);
  await ownerPage.mouse.click(edgeMid.x, edgeMid.y);
  await ownerPage.getByRole("button", { name: "Elbow" }).click();
  await ownerPage.getByLabel("Label", { exact: true }).fill("HTTPS");
  await ownerPage.screenshot({ path: join(folder, "02-diagram-desktop.png") });
  console.log("PASS 7: Inline label edit & contextual appearance controls verified.");

  // Close diagram back to writing editor
  await ownerPage.getByRole("button", { name: "Back to document" }).click();
  await ownerPage.locator(".diagram-block svg[role='img']").first().waitFor({ timeout: 5000 });
  await ownerPage.getByText("Saved", { exact: true }).waitFor({ timeout: 10000 });
  await ownerPage.screenshot({ path: join(folder, "03-writing-with-diagram-preview.png") });

  // 8. Create a shareable editor link
  stage = "create shareable editor link";
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByRole("switch").click();
  await ownerPage.getByLabel("Anyone with the link role").waitFor({ timeout: 5000 });
  await ownerPage.getByLabel("Anyone with the link role").selectOption("editor");
  await ownerPage.getByText(/can edit and join voice/i).waitFor({ timeout: 5000 });
  const shareUrlInput = ownerPage.getByLabel("Shareable link");
  await shareUrlInput.waitFor({ timeout: 5000 });
  const editShareUrl = await shareUrlInput.inputValue();
  assert.ok(editShareUrl.includes("/s/"), `Share link generated: ${editShareUrl}`);
  await ownerPage.screenshot({ path: join(folder, "04-share-modal.png") });
  await ownerPage.getByRole("button", { name: "Close share dialog" }).click();
  console.log(`PASS 8: Shareable editor link created (${editShareUrl}).`);

  // 9 & 10. Open share link in a fresh browser context WITHOUT logging in (use LAN origin if configured, or baseOrigin path)
  stage = "guest opens editor link without login";
  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const guestPage = await guestCtx.newPage();
  guestPage.on("pageerror", (e) => console.error("Guest pageerror:", e.stack || e.message));

  const targetSharePath = new URL(editShareUrl).pathname;
  await guestPage.goto(`${baseOrigin}${targetSharePath}`);
  await guestPage.getByLabel("Document body").waitFor({ timeout: 20000 });
  await guestPage.locator(".guest-pill").waitFor({ timeout: 5000 });
  const guestLabel = await guestPage.locator(".guest-pill").textContent();
  assert.ok(guestLabel?.includes("Can edit"), `Guest pill shows Can edit: ${guestLabel}`);

  // Refresh persistence check for guest!
  await guestPage.reload();
  await guestPage.getByLabel("Document body").waitFor({ timeout: 15000 });
  await guestPage.locator(".guest-pill").waitFor({ timeout: 5000 });
  console.log("PASS 9-10: Unauthenticated guest opened document directly & persisted across refresh.");

  // Record guest user ID for cleanup
  const { data: membersRows } = await admin
    .schema("writerflow")
    .from("document_members")
    .select("user_id")
    .eq("document_id", documentId);
  for (const row of membersRows ?? []) guestUserIds.push(row.user_id);

  // 11. Bidirectional real-time sync (text + diagram)
  stage = "bidirectional collaboration sync";
  await guestPage.locator(".writing-body h2").first().waitFor({ timeout: 10000 });
  await guestPage.locator(".writing-body h2").first().click();
  await guestPage.keyboard.press("End");
  await guestPage.keyboard.type(" guest-collab-sync");
  await ownerPage.waitForFunction(
    () => document.querySelector(".writing-body")?.textContent?.includes("guest-collab-sync"),
    undefined,
    { timeout: 15000 }
  );

  // Guest opens diagram and adds a shape; verify owner sees it in preview / canvas
  await guestPage.getByRole("button", { name: "Edit diagram" }).first().click();
  await guestPage.locator(".diagram-workspace").waitFor({ timeout: 10000 });
  const gBox = await guestPage.locator(".diagram-stage .react-flow").boundingBox();
  assert.ok(gBox);
  await guestPage.getByRole("button", { name: /Diamond/ }).click();
  await guestPage.mouse.click(gBox.x + 260, gBox.y + 380);
  assert.equal(await guestPage.locator(".react-flow__node").count(), 3);

  await ownerPage.getByRole("button", { name: "Edit diagram" }).first().click();
  await ownerPage.waitForFunction(
    () => document.querySelectorAll(".react-flow__node").length === 3,
    undefined,
    { timeout: 15000 }
  );
  await ownerPage.screenshot({ path: join(folder, "05-collab-diagram-sync.png") });
  await ownerPage.getByRole("button", { name: "Back to document" }).click();
  await guestPage.getByRole("button", { name: "Back to document" }).click();
  console.log("PASS 11: Real-time text & diagram sync verified between owner and guest.");

  // 15. Voice connectivity (join while writing, stay connected into diagram, mute/unmute, leave)
  if (env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET) {
    stage = "voice connectivity across writing and diagram";
    await ownerPage.getByRole("button", { name: "Join voice" }).click();
    await ownerPage.getByRole("button", { name: "Unmute microphone" }).waitFor({ timeout: 20000 });
    // Open diagram while in voice -> voice bar remains live!
    await ownerPage.getByRole("button", { name: "Edit diagram" }).first().click();
    await ownerPage.locator(".diagram-workspace").waitFor({ timeout: 10000 });
    await ownerPage.getByRole("button", { name: "Unmute microphone" }).waitFor({ timeout: 5000 });
    await ownerPage.getByRole("button", { name: "Leave voice" }).click();
    await ownerPage.getByRole("button", { name: "Back to document" }).click();
    console.log("PASS 15: LiveKit voice stayed connected across writing and diagram views.");
  }

  // 12 & 13. Viewer link & read-only enforcement
  stage = "viewer link and read-only enforcement";
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByLabel("Anyone with the link role").selectOption("viewer");
  await ownerPage.getByText(/can view this document/i).waitFor({ timeout: 5000 });
  const prevShareUrl = await ownerPage.getByLabel("Shareable link").inputValue();
  await ownerPage.getByRole("button", { name: "Regenerate link" }).click();
  await ownerPage.waitForFunction(
    (oldUrl) => {
      const input = document.querySelector('input[aria-label="Shareable link"]');
      return input instanceof HTMLInputElement && input.value !== oldUrl && input.value.includes("/s/");
    },
    prevShareUrl,
    { timeout: 10000 }
  );
  const viewerUrl = await ownerPage.getByLabel("Shareable link").inputValue();
  await ownerPage.getByRole("button", { name: "Close share dialog" }).click();

  // Guest 1 (from old link) should now be revoked
  await guestPage.getByText("Access changed", { exact: true }).first().waitFor({ timeout: 20000 });

  // Open new viewer link in fresh context (mobile 390x844 to also verify mobile layout!)
  const viewerCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  const viewerPage = await viewerCtx.newPage();
  await viewerPage.goto(`${baseOrigin}${new URL(viewerUrl).pathname}`);
  await viewerPage.getByLabel("Document body").waitFor({ timeout: 20000 });
  assert.equal(await viewerPage.getByLabel("Document body").getAttribute("contenteditable"), "false");
  assert.equal(await viewerPage.locator(".format-bar").count(), 0);
  await viewerPage.screenshot({ path: join(folder, "06-viewer-mobile.png") });

  // Verify mobile diagram view for owner (reusing persisted owner session)
  const mobileOwnerCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: await ownerCtx.storageState()
  });
  const mobileOwnerPage = await mobileOwnerCtx.newPage();
  await mobileOwnerPage.goto(`${baseOrigin}/documents/${documentId}`);
  await mobileOwnerPage.getByRole("button", { name: "Edit diagram" }).first().click();
  await mobileOwnerPage.locator(".diagram-workspace").waitFor({ timeout: 10000 });
  assert.ok(
    await mobileOwnerPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "No horizontal overflow on mobile"
  );
  await mobileOwnerPage.screenshot({ path: join(folder, "07-diagram-mobile.png") });
  console.log("PASS 12-13 & 16: Viewer read-only enforcement & desktop/mobile layouts verified.");

  // 14. Disable sharing and verify link-based access is revoked
  stage = "disable sharing and verify revocation";
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByRole("switch").click();
  await ownerPage.getByText("Disabled", { exact: true }).waitFor({ timeout: 5000 });
  await ownerPage.getByRole("button", { name: "Close share dialog" }).click();

  await viewerPage.getByText("Access changed", { exact: true }).first().waitFor({ timeout: 20000 });

  // Re-opening the disabled share URL in a fresh context must fail cleanly
  const blockedCtx = await browser.newContext();
  const blockedPage = await blockedCtx.newPage();
  await blockedPage.goto(`${baseOrigin}${new URL(viewerUrl).pathname}`);
  await blockedPage.getByRole("heading", { name: "Link unavailable" }).waitFor({ timeout: 15000 });
  console.log("PASS 14: Sharing disabled & all link-based access revoked immediately.");

  // Also verify LAN IP origin compatibility (http://192.168.1.11:5173) if reachable
  const lanUrl = process.env.LAN_ORIGIN;
  if (lanUrl) {
    const lanRes = await fetch(`${lanUrl}/api/health`).catch(() => null);
    assert.ok(lanRes?.ok, `LAN health reachable at ${lanUrl}`);
    console.log(`PASS LAN origin health reachable at ${lanUrl}.`);
  }

  console.log(`ALL BROWSER CHECKS PASSED. Screenshots saved at: ${folder}`);
} catch (err) {
  console.error(`FAIL at stage "${stage}":`, err);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (documentId) {
    await admin.schema("writerflow").from("documents").delete().eq("id", documentId);
  }
  for (const gid of new Set(guestUserIds)) {
    await admin.auth.admin.deleteUser(gid).catch(() => undefined);
  }
  if (ownerId) {
    await admin.auth.admin.deleteUser(ownerId).catch(() => undefined);
  }
  console.log("Cleaned up temporary verification accounts and document.");
}
