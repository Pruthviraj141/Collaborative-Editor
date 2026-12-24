import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadEnvironment } from "./environment.mjs";
const env = loadEnvironment();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false }
});
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});
const username = `writerflow${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
const password = crypto.randomUUID() + crypto.randomUUID();
let userId;
let documentId;
try {
  const first = await browser.newContext();
  const page = await first.newPage();
  await page.goto("http://localhost:5173/");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Documents", exact: true }).waitFor({ timeout: 30000 });
  const users = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  userId = users.data.users.find(
    (user) => user.email === `${username}@users.writerflow.invalid`
  )?.id;
  assert.ok(userId, "Supabase Auth did not create the internal account");
  await page.getByRole("button", { name: "New document" }).click();
  await page.getByLabel("Document body").waitFor();
  documentId = new URL(page.url()).pathname.split("/").pop();
  await page.reload();
  await page.getByLabel("Document body").waitFor({ timeout: 30000 });
  console.log("PASS username signup and automatic session restoration with the same document.");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("heading", { name: "Sign in to WriterFlow" }).waitFor();
  console.log("PASS logout.");
  const second = await browser.newContext();
  const returning = await second.newPage();
  await returning.goto("http://localhost:5173/");
  await returning.getByLabel("Username").fill(username.toUpperCase());
  await returning.getByLabel("Password").fill(password);
  await returning.getByRole("button", { name: "Continue" }).click();
  await returning
    .getByRole("heading", { name: "Documents", exact: true })
    .waitFor({ timeout: 30000 });
  await returning.getByRole("link", { name: /^Untitled Document Edited/ }).waitFor();
  console.log("PASS returning user on another browser context and document ownership.");
  const duplicate = await browser.newContext();
  const newPage = await duplicate.newPage();
  await newPage.goto("http://localhost:5173/");
  await newPage.getByRole("button", { name: "Create account" }).click();
  await newPage.getByLabel("Username").fill(username.toUpperCase());
  await newPage.getByLabel("Password").fill(password);
  await newPage.getByRole("button", { name: "Continue" }).click();
  await newPage.getByText("That username is taken.").waitFor();
  console.log("PASS case-insensitive username uniqueness.");
  await second.close();
  await duplicate.close();
  await first.close();
} finally {
  await browser.close();
  if (documentId) await admin.schema("writerflow").from("documents").delete().eq("id", documentId);
  if (userId) await admin.auth.admin.deleteUser(userId);
}
