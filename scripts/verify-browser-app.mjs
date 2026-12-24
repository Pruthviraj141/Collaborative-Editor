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
const folder = await mkdtemp(join(tmpdir(), "writerflow-app-"));
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});
const email = `writerflow-${crypto.randomUUID()}-owner@example.invalid`;
const password = crypto.randomUUID() + crypto.randomUUID();
let user;
const collaborators = [];
let stage = "desktop and mobile sign-in layout";
try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on("pageerror", () => console.error("Desktop frontend page error."));
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 1,
    hasTouch: true
  });
  for (const [page, name] of [
    [desktop, "desktop"],
    [mobile, "mobile"]
  ]) {
    await page.goto("http://localhost:5173/");
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(folder, `sign-in-${name}.png`) });
  }
  console.log(`PASS sign-in layout and horizontal width at 1440px/390px. Screenshots: ${folder}`);
  stage = "hosted test user and real browser sign-in";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  user = created.data.user;
  assert.ok(user && !created.error);
  await desktop.getByLabel("Email", { exact: true }).fill(email);
  await desktop.getByLabel("Password", { exact: true }).fill(password);
  await desktop.getByRole("button", { name: "Sign in", exact: true }).click();
  await desktop.getByRole("heading", { name: "Documents", exact: true }).waitFor();
  await desktop.screenshot({ path: join(folder, "dashboard.png") });
  await desktop.getByText("No documents here yet", { exact: true }).waitFor();
  await desktop.getByRole("button", { name: "Use dark theme" }).click();
  assert.equal(await desktop.locator("html").getAttribute("data-theme"), "dark");
  await desktop.screenshot({ path: join(folder, "dashboard-dark.png") });
  console.log("PASS hosted test-user browser sign-in, dashboard and theme toggle.");
  stage = "create a document using the real browser route";
  await desktop.getByRole("button", { name: "New document" }).click();
  await desktop.getByLabel("Document body").waitFor({ timeout: 12000 });
  console.log("PASS real browser document creation and authenticated editor connection.");
  stage = "type and receive durable acknowledgment";
  await desktop.getByLabel("Document body").fill("WriterFlow development smoke test");
  await desktop.getByText("Saved", { exact: true }).waitFor({ timeout: 10000 });
  console.log("PASS typing and durable acknowledgment.");
  if (process.env.WRITERFLOW_TEST_LIVE_SERVICES === "1") {
    const before = await desktop.locator(".diagram-block").count();
    stage = "open AI dialog and submit prompt";
    await desktop.getByRole("button", { name: "Generate", exact: true }).click();
    await desktop
      .getByLabel("Describe the diagram")
      .fill(
        "Show a browser calling a gateway, a document service, and a database, with labelled connections."
      );
    const reply = desktop.waitForResponse(
      (response) => response.url().endsWith("/ai") && response.request().method() === "POST",
      { timeout: 24000 }
    );
    await desktop.getByRole("button", { name: "Generate diagram", exact: true }).click();
    stage = "wait for Worker Groq reply";
    const response = await reply;
    console.log(`Worker AI route returned HTTP ${response.status()}.`);
    assert.ok(response.ok());
    stage = "validated AI graph appears as a diagram block";
    const blocks = desktop.locator(".diagram-block");
    const aiDiagram = blocks.filter({
      has: desktop.getByRole("img", { name: "Architecture diagram" })
    });
    await desktop.waitForFunction(
      (count) => document.querySelectorAll(".diagram-block svg[role=img]").length > count,
      before
    );
    await aiDiagram.last().getByRole("button", { name: "Edit diagram" }).click();
    await desktop.locator(".react-flow__node").first().waitFor();
    await desktop.getByRole("button", { name: "Back to document" }).click();
    console.log("PASS live Groq generation inserted an editable React Flow diagram.");
    stage = "real LiveKit connection through the application";
    await desktop.getByRole("button", { name: "Voice", exact: true }).click();
    await desktop.getByRole("button", { name: "Join voice", exact: true }).click();
    await desktop
      .getByRole("button", { name: "Unmute microphone", exact: true })
      .waitFor({ timeout: 20000 });
    await desktop.getByRole("button", { name: "Leave voice", exact: true }).click();
    console.log("PASS real document-scoped LiveKit room join and leave. Human audio not checked.");
  }
  const documentUrl = desktop.url();
  const documentId = new URL(documentUrl).pathname.split("/").pop();
  await desktop.screenshot({ path: join(folder, "document-dark.png") });
  if (process.env.WRITERFLOW_TEST_PROVIDERS_ONLY !== "1") {
    stage = "editor and viewer sign-in using isolated memberships";
    async function openAs(role, page) {
      const email = `writerflow-${crypto.randomUUID()}-${role}@example.invalid`;
      const password = crypto.randomUUID() + crypto.randomUUID();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true
      });
      assert.ok(data.user && !error);
      collaborators.push(data.user);
      const membership = await admin
        .schema("writerflow")
        .from("document_members")
        .insert({ document_id: documentId, user_id: data.user.id, role });
      assert.ok(!membership.error);
      await page.goto(documentUrl);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByLabel("Document body").waitFor({ timeout: 15000 });
    }
    await openAs("editor", mobile);
    const viewer = await browser.newPage();
    await openAs("viewer", viewer);
    assert.equal(await viewer.getByLabel("Document body").getAttribute("contenteditable"), "false");
    console.log("PASS separate editor and viewer browser sessions with hosted document roles.");
    stage = "concurrent collaborative text edits";
    await Promise.all([
      desktop
        .getByLabel("Document body")
        .press("End")
        .then(() => desktop.keyboard.insertText(" alpha")),
      mobile
        .getByLabel("Document body")
        .press("Home")
        .then(() => mobile.keyboard.insertText("beta "))
    ]);
    for (const page of [desktop, mobile, viewer])
      await page.waitForFunction(() => {
        const text = document.querySelector(".writing-body")?.textContent ?? "";
        return text.includes("alpha") && text.includes("beta");
      });
    await mobile.screenshot({ path: join(folder, "document-mobile.png") });
    stage = "collaborative diagram creation and editable JSON export";
    await desktop.getByRole("button", { name: "Diagram", exact: true }).click();
    stage = "insert and render diagram template";
    await desktop.getByLabel("Insert template").selectOption({ label: "Client and server" });
    await desktop.locator(".react-flow__node").first().waitFor();
    stage = "remote editor opens shared diagram";
    await mobile.getByRole("button", { name: "Edit diagram" }).click();
    await mobile.locator(".react-flow__node").first().waitFor();
    assert.equal(await mobile.locator(".react-flow__node").count(), 3);
    stage = "collaborative node movement and attached edge geometry";
    const first = desktop.locator(".react-flow__node").first();
    const firstId = await first.getAttribute("data-id");
    const remoteNode = mobile.locator(`.react-flow__node[data-id="${firstId}"]`);
    const before = await remoteNode.getAttribute("style");
    const edgeBefore = await mobile.locator(".react-flow__edge-path").first().getAttribute("d");
    const box = await first.boundingBox();
    assert.ok(box);
    await desktop.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await desktop.mouse.down();
    await desktop.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2 + 48, { steps: 8 });
    await desktop.mouse.up();
    await mobile.waitForFunction(
      ({ id, before, edgeBefore }) => {
        const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
        const edge = document.querySelector(".react-flow__edge-path");
        return (
          node &&
          edge &&
          node.getAttribute("style") !== before &&
          edge.getAttribute("d") !== edgeBefore
        );
      },
      { id: firstId, before, edgeBefore },
      { timeout: 10000 }
    );
    console.log("PASS dragged node and attached edges updated in the remote diagram.");
    await desktop.screenshot({ path: join(folder, "diagram-desktop.png") });
    await mobile.screenshot({ path: join(folder, "diagram-mobile.png") });
    for (const format of ["JSON", "SVG", "PNG"]) {
      stage = `download diagram ${format}`;
      const download = desktop.waitForEvent("download", { timeout: 10000 });
      await desktop.getByRole("button", { name: format, exact: true }).click();
      await (await download).saveAs(join(folder, `diagram.${format.toLowerCase()}`));
    }
    await desktop.getByRole("button", { name: "Back to document" }).click();
    await mobile.getByRole("button", { name: "Back to document" }).click();
    stage = "document print export";
    await desktop.emulateMedia({ media: "print" });
    const pdf = await desktop.pdf({ path: join(folder, "document.pdf"), printBackground: true });
    assert.ok(pdf.length > 5000);
    await desktop.emulateMedia({ media: "screen" });
    console.log("PASS collaborative text, diagram creation and PDF/PNG/SVG/JSON generation.");
    stage = "offline editing and reconnection";
    await mobile.context().setOffline(true);
    await mobile.getByLabel("Document body").click();
    await mobile.keyboard.insertText(" offline-recovery ");
    await mobile.context().setOffline(false);
    await desktop.waitForFunction(
      () => document.querySelector(".writing-body")?.textContent?.includes("offline-recovery"),
      undefined,
      { timeout: 20000 }
    );
    console.log("PASS offline edit reached second browser after reconnect.");
    stage = "owner revocation and viewer rejection";
    await desktop.getByRole("button", { name: "Share", exact: true }).click();
    const viewerRow = desktop
      .locator(".member-row")
      .filter({ hasText: collaborators[1].id.slice(0, 8) });
    await viewerRow.getByRole("button", { name: "Revoke" }).click();
    await viewer.getByText("Access changed", { exact: true }).first().waitFor({ timeout: 20000 });
    console.log("PASS owner revocation rejected the existing viewer on reconnect.");
  }
} catch {
  console.error(`FAIL at ${stage}. Request and credential details redacted.`);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (user) {
    const doc = await admin.schema("writerflow").from("documents").delete().eq("owner_id", user.id);
    for (const member of collaborators) {
      const removed = await admin.auth.admin.deleteUser(member.id);
      if (removed.error) process.exitCode = 1;
    }
    const cleanup = await admin.auth.admin.deleteUser(user.id);
    if (doc.error || cleanup.error) {
      console.error("Fixture cleanup could not be confirmed.");
      process.exitCode = 1;
    } else console.log("PASS browser fixture cleanup.");
  }
}
