import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { loadEnvironment, request } from "./environment.mjs";
const e = loadEnvironment();
const admin = createClient(e.SUPABASE_URL, e.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const users = [],
  documents = [],
  objects = [];
const run = crypto.randomUUID();

let cleanupFailed = false;
let statusDetail = "";
let stage = "service-role schema preflight";
async function api(method, table, token, body, query = "", representation = true) {
  const r = await request(`${e.SUPABASE_URL}/rest/v1/${table}${query}`, {
    method,
    headers: {
      apikey: e.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      "Accept-Profile": "writerflow",
      "Content-Profile": "writerflow",
      "Content-Type": "application/json",
      Prefer: representation ? "return=representation" : "return=minimal"
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  return { status: r.status, ok: r.ok, body: await r.json().catch(() => null) };
}
function ok(result) {
  if (!result.ok) {
    const code = result.body?.code;
    statusDetail = ` (HTTP ${result.status}${typeof code === "string" && /^(?:[0-9A-Z]{5}|PGRST[0-9]{3})$/.test(code) ? `, ${code}` : ""})`;
    const message = result.body?.message;
    if (typeof message === "string") {
      if (message.includes("row-level security")) statusDetail += " RLS rejected the write.";
      else if (message.includes("permission denied for schema"))
        statusDetail += " Schema grant missing.";
      else if (message.includes("permission denied for table"))
        statusDetail += " Table grant missing.";
      else if (message.includes("permission denied for function"))
        statusDetail += " Function grant missing.";
    }
  }
  assert.ok(result.ok, `Unexpected Data API status ${result.status}`);
  return result.body;
}
function denied(result) {
  assert.ok(
    [401, 403].includes(result.status) || (Array.isArray(result.body) && result.body.length === 0),
    "Unauthorized operation succeeded"
  );
}
try {
  const preflight = await request(`${e.SUPABASE_URL}/rest/v1/documents?select=id&limit=0`, {
    headers: {
      apikey: e.SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${e.SUPABASE_SECRET_KEY}`,
      "Accept-Profile": "writerflow"
    }
  });
  if (!preflight.ok) {
    console.log(
      `Supabase hosted verification: CONFIGURED BUT UNTESTED — schema preflight HTTP ${preflight.status}; no test users or records created.`
    );
    process.exitCode = 1;
  } else {
    stage = "temporary owner/editor/viewer/outsider Auth users";
    for (const role of ["owner", "editor", "viewer", "outsider"]) {
      const password = crypto.randomUUID() + crypto.randomUUID();
      const email = `writerflow-${run}-${role}@example.invalid`;
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      assert.ok(created.data.user && !created.error, "Temporary Auth user creation failed");
      const user = { id: created.data.user.id, role };
      users.push(user);
      const client = createClient(e.SUPABASE_URL, e.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const signed = await client.auth.signInWithPassword({ email, password });
      assert.ok(!signed.error && signed.data.session, "Temporary user sign-in failed");
      user.token = signed.data.session.access_token;
    }
    const [owner, editor, viewer, outsider] = users;
    stage = "owner and outsider document creation";
    for (const user of [owner, outsider]) {
      const id = crypto.randomUUID();
      documents.push(id);
      ok(
        await api(
          "POST",
          "documents",
          user.token,
          {
            id,
            title: "Phase 0.5 isolated verification",
            owner_id: user.id
          },
          "",
          false
        )
      );
    }
    const [doc, other] = documents;
    stage = "editor/viewer membership creation";
    ok(
      await api(
        "POST",
        "document_members",
        owner.token,
        [
          { document_id: doc, user_id: editor.id, role: "editor" },
          { document_id: doc, user_id: viewer.id, role: "viewer" }
        ],
        "",
        false
      )
    );
    stage = "authenticated table reachability";
    for (const table of [
      "profiles",
      "documents",
      "document_members",
      "document_invites",
      "document_versions",
      "document_assets"
    ])
      ok(await api("GET", table, owner.token, undefined, "?select=*&limit=0"));
    console.log(
      "Supabase tables/Data API: PASS — all six expected tables reachable with authenticated user JWT."
    );
    stage = "member document reads and outsider isolation";
    for (const user of [owner, editor, viewer])
      assert.equal(
        ok(await api("GET", "documents", user.token, undefined, `?id=eq.${doc}`)).length,
        1
      );
    for (const [user, id] of [
      [outsider, doc],
      [owner, other],
      [editor, other],
      [viewer, other]
    ])
      assert.equal(
        ok(await api("GET", "documents", user.token, undefined, `?id=eq.${id}`)).length,
        0
      );
    stage = "owner update and unauthorized write rejection";
    ok(await api("PATCH", "documents", owner.token, { title: "Owner updated" }, `?id=eq.${doc}`));
    for (const user of [editor, viewer, outsider]) {
      denied(await api("PATCH", "documents", user.token, { title: "FORBIDDEN" }, `?id=eq.${doc}`));
      denied(await api("DELETE", "documents", user.token, undefined, `?id=eq.${doc}`));
    }
    assert.equal(
      ok(await api("GET", "documents", owner.token, undefined, `?id=eq.${doc}`))[0].title,
      "Owner updated"
    );
    const spoofedId = crypto.randomUUID();
    documents.push(spoofedId);
    denied(
      await api("POST", "documents", outsider.token, {
        id: spoofedId,
        title: "FORBIDDEN ownership",
        owner_id: owner.id
      })
    );
    denied(
      await api("POST", "document_members", viewer.token, {
        document_id: doc,
        user_id: outsider.id,
        role: "editor"
      })
    );
    const anon = await request(`${e.SUPABASE_URL}/rest/v1/documents?select=id`, {
      headers: { apikey: e.SUPABASE_PUBLISHABLE_KEY, "Accept-Profile": "writerflow" }
    });
    assert.ok(!anon.ok, "Anonymous documents exposed");
    console.log(
      "Supabase hosted RLS: PASS — owner CRUD, member reads, viewer/editor metadata mutation rejection, outsider isolation, ownership spoof rejection, anonymous denial and membership escalation rejection."
    );
    stage = "private Storage authorization";
    const bytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9kAAAAASUVORK5CYII=",
      "base64"
    );
    const path = `${doc}/${crypto.randomUUID()}.png`;
    objects.push(path);
    const registered = await admin.schema("writerflow").from("document_assets").insert({
      document_id: doc,
      storage_path: path,
      mime_type: "image/png",
      byte_length: bytes.length,
      created_by: editor.id
    });
    assert.ok(!registered.error, "Asset registration failed");
    const storage = async (method, token, body) =>
      request(
        `${e.SUPABASE_URL}/storage/v1/object${method === "GET" ? "/authenticated" : ""}/writerflow-assets/${path}`,
        {
          method,
          headers: {
            apikey: e.SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${token}`,
            "Content-Type": "image/png"
          },
          ...(body ? { body } : {})
        }
      );
    assert.ok((await storage("POST", editor.token, bytes)).ok, "Registered editor upload failed");
    assert.ok((await storage("GET", viewer.token)).ok, "Viewer asset read failed");
    assert.ok(!(await storage("GET", outsider.token)).ok, "Outsider asset exposed");
    assert.ok(!(await storage("PUT", viewer.token, bytes)).ok, "Viewer asset overwrite allowed");
    const viewerClient = createClient(e.SUPABASE_URL, e.SUPABASE_PUBLISHABLE_KEY, {
      global: { headers: { Authorization: `Bearer ${viewer.token}` } },
      auth: { persistSession: false }
    });
    const removal = await viewerClient.storage.from("writerflow-assets").remove([path]);
    assert.ok(removal.error || removal.data?.length === 0, "Viewer asset delete allowed");
    assert.ok((await storage("GET", owner.token)).ok, "Asset was removed by unauthorized viewer");
    console.log(
      "Supabase hosted Storage: PASS — editor registered upload, viewer/owner read, outsider read rejection, viewer overwrite/delete rejection."
    );
    stage = "delete viewer membership";
    ok(
      await api(
        "DELETE",
        "document_members",
        owner.token,
        undefined,
        `?document_id=eq.${doc}&user_id=eq.${viewer.id}`,
        false
      )
    );
    stage = "revoked viewer document access rejection";
    assert.equal(
      ok(await api("GET", "documents", viewer.token, undefined, `?id=eq.${doc}`)).length,
      0
    );
    stage = "revoked viewer asset access rejection";
    assert.ok(!(await storage("GET", viewer.token)).ok, "Revoked viewer retains asset access");
    stage = "owner document deletion";
    ok(await api("DELETE", "documents", owner.token, undefined, `?id=eq.${doc}`, false));
    assert.equal(
      ok(await api("GET", "documents", owner.token, undefined, `?id=eq.${doc}`)).length,
      0
    );
    console.log(
      "Supabase revocation and document deletion: PASS. Index/catalog policy definitions still require SQL-level inspection."
    );
  }
} catch {
  process.exitCode = 1;
  console.log(
    `Supabase hosted verification: FAIL at ${stage}${statusDetail} — provider details and credentials redacted.`
  );
} finally {
  if (objects.length) {
    const r = await admin.storage.from("writerflow-assets").remove(objects);
    if (r.error) cleanupFailed = true;
  }
  for (const id of documents) {
    const r = await admin.schema("writerflow").from("documents").delete().eq("id", id);
    if (r.error) cleanupFailed = true;
  }
  for (const u of users) {
    const r = await admin.auth.admin.deleteUser(u.id);
    if (r.error) cleanupFailed = true;
  }
  if (users.length) {
    console.log(
      cleanupFailed
        ? "Supabase cleanup: inspect test run locally; cleanup may be incomplete."
        : "Supabase cleanup: PASS — temporary users, documents and objects removed."
    );
  }
  if (cleanupFailed) process.exitCode = 1;
}
