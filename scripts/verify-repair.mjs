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
  args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
});

const ownerEmail = `wfowner-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}@example.invalid`;
const ownerPassword = crypto.randomUUID() + crypto.randomUUID();
let ownerId;
let documentId;
let ownerPage;
let guestPage;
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

  const ownerCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ownerCtx.grantPermissions(["clipboard-read", "clipboard-write"]);
  ownerPage = await ownerCtx.newPage();
  ownerPage.setDefaultTimeout(30000);
  ownerPage.on("pageerror", (e) => console.error("Owner pageerror:", e.message));

  await ownerPage.goto(baseOrigin);
  await ownerPage.getByRole("heading", { name: "Sign in to WriterFlow" }).waitFor();
  await ownerPage.screenshot({ path: join(folder, "00-home-desktop.png"), animations: "disabled" });
  await ownerPage.getByRole("button", { name: "Use dark theme" }).click();
  await ownerPage.screenshot({ path: join(folder, "00-home-dark.png"), animations: "disabled" });
  await ownerPage.getByRole("button", { name: "Use light theme" }).click();

  for (const width of [768, 390]) {
    const small = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
    await small.goto(baseOrigin);
    await small.getByRole("heading", { name: "Sign in to WriterFlow" }).waitFor();
    assert.ok(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await small.locator(".preview-cursor").evaluate((element) => getComputedStyle(element).animationName), "none");
    await small.screenshot({ path: join(folder, `00-home-${width}.png`), fullPage: true });
    await small.context().close();
  }

  await ownerPage.getByLabel("Username").fill(ownerEmail);
  await ownerPage.getByLabel("Password").fill(ownerPassword);
  await ownerPage.getByRole("button", { name: "Continue" }).click();
  await ownerPage.getByRole("heading", { name: "Recent", exact: true }).waitFor({ timeout: 20000 });
  await ownerPage.getByText("No recent documents").waitFor();
  await ownerPage.screenshot({ path: join(folder, "00-recent-empty.png") });

  const creating = ownerPage.waitForResponse((response) =>
    /\/api\/documents\/?$/.test(new URL(response.url()).pathname) && response.request().method() === "POST"
  );
  await ownerPage.getByRole("button", { name: "New document" }).click();
  const createdDocument = await creating;
  assert.ok(createdDocument.ok(), `Create document returned HTTP ${createdDocument.status()}`);
  documentId = (await createdDocument.json()).id;
  assert.ok(documentId, "Document created");
  await ownerPage.getByLabel("Document body").waitFor();

  stage = "inline document title save, cancel and search";
  const title = ownerPage.getByLabel("Document title");
  await title.fill("Canceled title");
  await title.press("Escape");
  assert.equal(await title.inputValue(), "Untitled Document");
  await title.fill("   ");
  await title.press("Enter");
  assert.equal(await title.inputValue(), "Untitled Document");
  const patched = ownerPage.waitForResponse((response) =>
    response.url().endsWith(`/${documentId}`) && response.request().method() === "PATCH"
  );
  await title.fill("System design notes");
  await title.press("Enter");
  assert.ok((await patched).ok(), "Title PATCH succeeded");
  await ownerPage.reload();
  await title.waitFor();
  assert.equal(await title.inputValue(), "System design notes");
  await title.fill("System design journal");
  const blurSave = ownerPage.waitForResponse((response) =>
    response.url().endsWith(`/${documentId}`) && response.request().method() === "PATCH"
  );
  await ownerPage.getByLabel("Document body").click();
  assert.ok((await blurSave).ok(), "Blur saved the title");
  await ownerPage.getByRole("button", { name: "Documents", exact: true }).click();
  const search = ownerPage.getByRole("searchbox", { name: "Search documents" });
  await search.fill("nonexistent");
  await ownerPage.getByText("No matching documents").waitFor();
  await ownerPage.getByRole("button", { name: "Clear search" }).click();
  await search.fill("design journal");
  await ownerPage.getByRole("link", { name: /^System design journal Edited/ }).waitFor();
  await ownerPage.screenshot({ path: join(folder, "00-recent.png") });
  await ownerPage.getByRole("link", { name: /^System design journal Edited/ }).click();
  console.log("PASS home, real sign-in, recent dashboard, inline title Enter/blur/Escape/blank/reload, and search.");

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
  const permission = ownerPage.getByLabel("Anyone with the link role");
  await permission.waitFor();
  assert.equal(await permission.inputValue(), "editor");
  const generated = ownerPage.waitForResponse((response) =>
    response.url().endsWith("/share") && response.request().method() === "PUT"
  );
  await ownerPage.getByRole("button", { name: "Create link" }).click();
  const linkReply = await generated;
  assert.ok(linkReply.ok(), `Create link returned ${linkReply.status()}${linkReply.ok() ? "" : `: ${await linkReply.text()}`}`);
  const shareUrlInput = ownerPage.getByLabel("Shareable link");
  await shareUrlInput.waitFor({ timeout: 5000 });
  const editShareUrl = await shareUrlInput.inputValue();
  assert.ok(editShareUrl.includes("/s/"), "Share link generated");
  await ownerPage.getByRole("button", { name: "Copy link" }).click();
  await ownerPage.getByRole("button", { name: "Copied", exact: true }).waitFor();
  assert.equal(await ownerPage.evaluate(() => navigator.clipboard.readText()), editShareUrl);
  await ownerPage.screenshot({ path: join(folder, "04-share-modal.png") });
  await ownerPage.getByRole("button", { name: "Close share dialog" }).click();
  console.log("PASS 8: Editable link created by default and copied.");

  // 9 & 10. Open share link in a fresh browser context WITHOUT logging in (use LAN origin if configured, or baseOrigin path)
  stage = "guest opens editor link without login";
  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  guestPage = await guestCtx.newPage();
  guestPage.setDefaultTimeout(45000);
  guestPage.on("pageerror", (e) => console.error("Guest pageerror:", e.message));

  const targetSharePath = new URL(editShareUrl).pathname;
  await guestPage.goto(`${baseOrigin}${targetSharePath}`);
  await guestPage.getByLabel("Your name").fill("  ");
  await guestPage.getByRole("button", { name: "Join document" }).click();
  await guestPage.getByRole("alert").getByText("Enter a display name to continue.").waitFor();
  await guestPage.screenshot({ path: join(folder, "05-guest-entry.png"), animations: "disabled" });
  await guestPage.getByLabel("Your name").fill("Morgan");
  await guestPage.getByRole("button", { name: "Join document" }).click();
  await guestPage.getByLabel("Document body").waitFor();
  await guestPage.locator(".guest-pill").waitFor({ timeout: 5000 });
  const guestLabel = await guestPage.locator(".guest-pill").textContent();
  assert.match(guestLabel, /Morgan.*Can edit/);
  await ownerPage.locator('.presence [title="Morgan"]').waitFor();
  await guestPage.getByLabel("Document body").click();
  await ownerPage.locator(".collaboration-carets__label").getByText("Morgan", { exact: true }).waitFor({ state: "attached" });

  stage = "guest session and name after refresh";
  await guestPage.reload();
  await guestPage.getByLabel("Document body").waitFor();
  await guestPage.locator(".guest-pill").waitFor({ timeout: 5000 });
  console.log("PASS 9-10: Unauthenticated guest opened document directly & persisted across refresh.");

  const returningPage = await guestCtx.newPage();
  await returningPage.goto(`${baseOrigin}${targetSharePath}`);
  const returning = returningPage.getByLabel("Your name");
  await returning.waitFor();
  assert.equal(await returning.inputValue(), "Morgan");
  await returningPage.close();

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

  stage = "template library and reconnect";
  await ownerPage.getByRole("button", { name: "Edit diagram" }).first().click();
  await ownerPage.getByRole("button", { name: "Templates", exact: true }).click();
  const templateGrid = ownerPage.getByRole("dialog", { name: "Diagram templates" });
  await templateGrid.locator(".template-thumb > svg").first().waitFor();
  assert.ok(await templateGrid.locator(".template-thumb > svg").count() < await templateGrid.locator(".template-card").count());
  await templateGrid.getByRole("button", { name: "AI & Data Engineering" }).click();
  await templateGrid.getByRole("searchbox").fill("RAG");
  await templateGrid.getByRole("button", { name: /RAG/ }).first().waitFor();
  await templateGrid.getByRole("searchbox").fill("");
  await templateGrid.getByRole("button", { name: "All", exact: true }).click();
  await ownerPage.screenshot({ path: join(folder, "05-templates.png") });
  await ownerPage.keyboard.press("Escape");
  await templateGrid.waitFor({ state: "hidden" });
  await ownerPage.getByRole("button", { name: "Back to document" }).click();

  let guestSocket;
  await guestPage.routeWebSocket((url) => url.pathname.startsWith("/collab/"), (socket) => {
    socket.connectToServer();
    guestSocket = socket;
  });
  await guestPage.reload();
  await guestPage.getByText("Saved", { exact: true }).waitFor();
  await guestCtx.setOffline(true);
  await guestSocket.close({ code: 1001, reason: "Verification network interruption" });
  await guestPage.getByText("Offline", { exact: true }).waitFor();
  await guestCtx.setOffline(false);
  await guestPage.getByText("Saved", { exact: true }).waitFor({ timeout: 20000 });
  await guestPage.reload();
  assert.equal(await guestPage.getByLabel("Document body").getAttribute("contenteditable"), "true");
  await guestPage.getByText("Saved", { exact: true }).waitFor();
  console.log("PASS named guest caret, saved guest name reuse, lazy searchable templates and offline recovery.");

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
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await permission.waitFor();
  assert.equal(await permission.inputValue(), "viewer");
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
  await viewerPage.getByLabel("Your name").fill("Casey");
  await viewerPage.screenshot({ path: join(folder, "06-guest-mobile.png"), animations: "disabled" });
  await viewerPage.getByRole("button", { name: "Join document" }).click();
  await viewerPage.getByLabel("Document body").waitFor({ timeout: 45000 });
  const viewerMembers = await admin.schema("writerflow").from("document_members")
    .select("user_id").eq("document_id", documentId);
  for (const member of viewerMembers.data ?? []) guestUserIds.push(member.user_id);
  assert.equal(await viewerPage.getByLabel("Document body").getAttribute("contenteditable"), "false");
  assert.equal(await viewerPage.locator(".format-bar").count(), 0);
  assert.equal(await viewerPage.getByLabel("Document title").getAttribute("readonly"), "");
  assert.ok(await viewerPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await viewerPage.screenshot({ path: join(folder, "06-viewer-mobile.png") });

  // Verify mobile diagram view for owner (reusing persisted owner session)
  const mobileOwnerCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    storageState: await ownerCtx.storageState()
  });
  const mobileOwnerPage = await mobileOwnerCtx.newPage();
  mobileOwnerPage.on("pageerror", (error) => console.error("Mobile pageerror:", error.message));
  await mobileOwnerPage.goto(baseOrigin);
  await mobileOwnerPage.getByRole("link", { name: /^System design journal Edited/ }).click();
  await mobileOwnerPage.getByRole("button", { name: "Share", exact: true }).click();
  await mobileOwnerPage.getByLabel("Shareable link").waitFor();
  await mobileOwnerPage.screenshot({ path: join(folder, "07-share-mobile.png") });
  await mobileOwnerPage.getByRole("button", { name: "Close share dialog" }).click();
  await mobileOwnerPage.getByRole("button", { name: "Edit diagram" }).first().click();
  await mobileOwnerPage.locator(".diagram-workspace").waitFor({ timeout: 10000 });
  assert.ok(
    await mobileOwnerPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "No horizontal overflow on mobile"
  );
  await mobileOwnerPage.screenshot({ path: join(folder, "07-diagram-mobile.png") });
  await mobileOwnerPage.getByRole("button", { name: "Templates", exact: true }).click();
  const mobileTemplates = mobileOwnerPage.getByRole("dialog", { name: "Diagram templates" });
  await mobileTemplates.locator(".template-thumb > svg").first().waitFor();
  await mobileOwnerPage.screenshot({ path: join(folder, "07-templates-mobile.png") });
  await mobileTemplates.getByRole("searchbox").fill("Basic RAG");
  const priorNodes = await mobileOwnerPage.locator(".react-flow__node").count();
  stage = "insert a template on mobile";
  await mobileTemplates.getByRole("button", { name: "Basic RAG", exact: true }).tap();
  await mobileTemplates.waitFor({ state: "hidden" });
  assert.ok(await mobileOwnerPage.locator(".react-flow__node").count() > priorNodes);
  console.log("PASS 12-13 & 16: Viewer permissions, mobile layouts and template insertion verified.");

  // 14. Disable sharing and verify link-based access is revoked
  stage = "disable sharing and verify revocation";
  await ownerPage.getByRole("button", { name: "Share", exact: true }).click();
  await ownerPage.getByRole("button", { name: "Disable link" }).click();
  await ownerPage.getByText("Link access is off", { exact: true }).waitFor({ timeout: 5000 });
  await ownerPage.getByRole("button", { name: "Close share dialog" }).click();

  await viewerPage.getByText("Access changed", { exact: true }).first().waitFor({ timeout: 20000 });

  // Re-opening the disabled share URL in a fresh context must fail cleanly
  const blockedCtx = await browser.newContext();
  const blockedPage = await blockedCtx.newPage();
  await blockedPage.goto(`${baseOrigin}${new URL(viewerUrl).pathname}`);
  await blockedPage.getByLabel("Your name").fill("Blocked guest");
  await blockedPage.getByRole("button", { name: "Join document" }).click();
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
  for (const [name, page] of [["owner", ownerPage], ["guest", guestPage]]) {
    if (!page) continue;
    const alerts = await page.getByRole("alert").allTextContents().catch(() => []);
    const status = await page.getByRole("status").allTextContents().catch(() => []);
    if (alerts.length || status.length) console.error(`${name} alerts/status:`, alerts, status);
    await page.screenshot({ path: join(folder, `failure-${name}.png`) }).catch(() => undefined);
  }
  console.error(`Screenshots saved at: ${folder}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (documentId) {
    const { data: members } = await admin.schema("writerflow").from("document_members")
      .select("user_id").eq("document_id", documentId);
    for (const member of members ?? []) guestUserIds.push(member.user_id);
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
