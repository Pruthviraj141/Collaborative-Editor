import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import { z } from "zod";
import { duplicateDocument } from "./duplicate";
import { generateDiagram } from "./ai";
import { checkpoint, downloadVersion, restoreVersion } from "./versions";
import type { Bindings } from "./index";
import { access, database, digest, identity, isGuestUser, metadata } from "./access";
import { getOwnerShareSettings, updateOwnerShareSettings } from "./share";

const uuid = z.uuid();
const title = z.string().trim().min(1).max(180);
const role = z.enum(["editor", "viewer"]);
const tokenOf = (header?: string) => (header?.startsWith("Bearer ") ? header.slice(7) : "");
const base = new Hono<{ Bindings: Bindings }>();
const voiceRoom = (id: string) => `writerflow:${id}`;

function assertSyncOk(error: unknown) {
  if (error)
    throw new HTTPException(503, {
      message: "The document database could not complete this request."
    });
}

base.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return c.json({ error: "Check the values you entered." }, 400);
  return c.json({ error: "The request could not be completed." }, 500);
});

base.get("/", async (c) => {
  const token = tokenOf(c.req.header("Authorization"));
  const user = await identity(c.env, token);
  const result = await database(c.env, token)
    .schema("writerflow")
    .from("documents")
    .select(metadata)
    .order("updated_at", { ascending: false })
    .limit(250);
  assertSyncOk(result.error);
  return c.json({ documents: result.data, userId: user.id, isGuest: isGuestUser(user) });
});

base.post("/", async (c) => {
  const input = z.object({ title }).parse(await c.req.json());
  const token = tokenOf(c.req.header("Authorization"));
  const user = await identity(c.env, token);
  if (isGuestUser(user))
    throw new HTTPException(403, { message: "Sign in with an account to create new documents." });
  const id = crypto.randomUUID();
  const result = await database(c.env, token)
    .schema("writerflow")
    .from("documents")
    .insert({ id, title: input.title, owner_id: user.id });
  assertSyncOk(result.error);
  return c.json({ id }, 201);
});

base.post("/accept", async (c) => {
  const { code } = z.object({ code: uuid }).parse(await c.req.json());
  const token = tokenOf(c.req.header("Authorization"));
  const user = await identity(c.env, token);
  if (isGuestUser(user))
    throw new HTTPException(403, {
      message: "Sign in with an account to accept personal invitations."
    });
  const tokenHash = await digest(code);
  const db = database(c.env).schema("writerflow");
  const invite = await db
    .from("document_invites")
    .select("id,document_id,email,role,expires_at,accepted_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (
    invite.error ||
    !invite.data ||
    invite.data.accepted_at !== null ||
    new Date(invite.data.expires_at).getTime() <= Date.now() ||
    !user.email ||
    user.email.toLowerCase() !== invite.data.email
  )
    throw new HTTPException(403, { message: "Invitation unavailable for this account." });
  const doc = await db
    .from("documents")
    .select("id,owner_id,archived_at")
    .eq("id", invite.data.document_id)
    .maybeSingle();
  if (doc.error || !doc.data || doc.data.archived_at || doc.data.owner_id === user.id)
    throw new HTTPException(403, { message: "Invitation unavailable for this account." });
  const inserted = await db
    .from("document_members")
    .upsert(
      { document_id: invite.data.document_id, user_id: user.id, role: invite.data.role },
      { onConflict: "document_id,user_id", ignoreDuplicates: true }
    );
  assertSyncOk(inserted.error);
  await db
    .from("document_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.data.id);
  return c.json({ id: invite.data.document_id });
});

const document = new Hono<{
  Bindings: Bindings;
  Variables: { authorization: Awaited<ReturnType<typeof access>>; token: string; id: string };
}>();
document.use("*", async (c, next) => {
  const id = uuid.parse(c.req.param("id"));
  const token = tokenOf(c.req.header("Authorization"));
  c.set("authorization", await access(c.env, token, id));
  c.set("token", token);
  c.set("id", id);
  await next();
});

export async function invalidateDocumentAccess(
  env: Bindings,
  id: string,
  epoch: number,
  userId?: string
) {
  const requests = [
    env.DOCUMENTS.getByName(`${id}:${epoch}`).fetch("https://room.internal/invalidate", {
      method: "POST"
    })
  ];
  if (userId && env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET) {
    const service = new RoomServiceClient(
      env.LIVEKIT_URL.replace(/^wss:/, "https:"),
      env.LIVEKIT_API_KEY,
      env.LIVEKIT_API_SECRET
    );
    requests.push(service.removeParticipant(voiceRoom(id), userId).then(() => new Response()));
  }
  await Promise.allSettled(requests);
}

document.get("/", (c) =>
  c.json({
    document: c.var.authorization.document,
    role: c.var.authorization.role,
    isGuest: isGuestUser(c.var.authorization.user)
  })
);
document.patch("/", async (c) => {
  const { role: permission } = c.var.authorization;
  const input = z
    .object({ title: title.optional(), archived_at: z.iso.datetime().nullable().optional() })
    .strict()
    .parse(await c.req.json());
  if (permission === "viewer" || (input.archived_at !== undefined && permission !== "owner"))
    throw new HTTPException(403, {
      message: "You do not have permission to change this document."
    });
  const db = database(c.env, permission === "owner" ? c.var.token : undefined).schema("writerflow");
  assertSyncOk((await db.from("documents").update(input).eq("id", c.var.id)).error);
  if (input.archived_at !== undefined)
    await invalidateDocumentAccess(c.env, c.var.id, c.var.authorization.document.content_epoch);
  return c.json({ ok: true });
});

document.delete("/", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  assertSyncOk(
    (
      await database(c.env, c.var.token)
        .schema("writerflow")
        .from("documents")
        .delete()
        .eq("id", c.var.id)
    ).error
  );
  await invalidateDocumentAccess(c.env, c.var.id, c.var.authorization.document.content_epoch);
  return c.json({ ok: true });
});

document.get("/share", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  return c.json(await getOwnerShareSettings(c.env, c.req.raw, c.var.id));
});

document.put("/share", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  return c.json(
    await updateOwnerShareSettings(
      c.env,
      c.req.raw,
      c.var.id,
      c.var.authorization.user.id,
      c.var.authorization.document.content_epoch,
      await c.req.json()
    )
  );
});

document.get("/members", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  const result = await database(c.env, c.var.token)
    .schema("writerflow")
    .from("document_members")
    .select("user_id,role")
    .eq("document_id", c.var.id);
  assertSyncOk(result.error);
  return c.json({ members: result.data });
});

document.post("/invites", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  const input = z
    .object({ username: z.string().trim().toLowerCase(), role })
    .parse(await c.req.json());
  const legacyEmail = z.email().max(320).safeParse(input.username);
  if (!legacyEmail.success && !/^[a-z][a-z0-9_]{2,29}$/.test(input.username))
    throw new HTTPException(400, { message: "Enter a valid username." });
  const email = legacyEmail.success
    ? legacyEmail.data
    : `${input.username}@users.writerflow.invalid`;
  const code = crypto.randomUUID();
  assertSyncOk(
    (
      await database(c.env)
        .schema("writerflow")
        .from("document_invites")
        .insert({
          email,
          role: input.role,
          token_hash: await digest(code),
          created_by: c.var.authorization.user.id,
          document_id: c.var.id,
          expires_at: new Date(Date.now() + 86400000).toISOString()
        })
    ).error
  );
  return c.json({ code }, 201);
});

document.patch("/members/:user", async (c) => {
  if (c.var.authorization.role !== "owner") throw new HTTPException(403);
  const userId = uuid.parse(c.req.param("user"));
  const input = z.object({ role: role.nullable() }).parse(await c.req.json());
  const table = database(c.env, c.var.token).schema("writerflow").from("document_members");
  const operation = input.role ? table.update({ role: input.role }) : table.delete();
  assertSyncOk((await operation.eq("document_id", c.var.id).eq("user_id", userId)).error);
  await invalidateDocumentAccess(
    c.env,
    c.var.id,
    c.var.authorization.document.content_epoch,
    userId
  );
  return c.json({ ok: true });
});

const imageTypes = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"]
]);
document.post("/assets", async (c) => {
  const { role: permission, document: row, user } = c.var.authorization;
  if (permission === "viewer" || row.archived_at) throw new HTTPException(403);
  const mime = c.req.header("Content-Type") ?? "";
  const suffix = imageTypes.get(mime);
  if (!suffix) throw new HTTPException(415, { message: "Choose a PNG, JPEG, WebP or GIF image." });
  const limit = 10 * 1024 * 1024;
  const reader = c.req.raw.body?.getReader();
  if (!reader) throw new HTTPException(400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const value = await reader.read();
    if (value.done) break;
    length += value.value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new HTTPException(413, { message: "Images must be under 10 MB." });
    }
    chunks.push(value.value);
  }
  if (!length) throw new HTTPException(400);
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const id = crypto.randomUUID();
  const path = `${c.var.id}/${id}.${suffix}`;
  const db = database(c.env);
  const storage = db.storage.from("writerflow-assets");
  assertSyncOk((await storage.upload(path, bytes, { contentType: mime })).error);
  const result = await db.schema("writerflow").from("document_assets").insert({
    id,
    document_id: c.var.id,
    storage_path: path,
    mime_type: mime,
    byte_length: length,
    created_by: user.id
  });
  if (result.error) {
    await storage.remove([path]);
    assertSyncOk(result.error);
  }
  return c.json({ id }, 201);
});

document.get("/assets/:asset", async (c) => {
  const asset = uuid.parse(c.req.param("asset"));
  const db = database(c.env, c.var.token);
  const result = await db
    .schema("writerflow")
    .from("document_assets")
    .select("storage_path,mime_type")
    .eq("id", asset)
    .eq("document_id", c.var.id)
    .maybeSingle();
  if (!result.data || result.error) throw new HTTPException(404);
  const download = await db.storage.from("writerflow-assets").download(result.data.storage_path);
  if (!download.data || download.error) throw new HTTPException(404);
  return new Response(download.data, {
    headers: {
      "Content-Type": result.data.mime_type,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
});

document.post("/duplicate", async (c) => {
  const { user, document: row } = c.var.authorization;
  return c.json(
    {
      id: await duplicateDocument(
        c.env,
        c.var.token,
        c.var.id,
        row.content_epoch,
        user.id,
        row.title
      )
    },
    201
  );
});

document.get("/versions", async (c) => {
  const db = database(c.env, c.var.token).schema("writerflow");
  const result = await db
    .from("document_versions")
    .select("id,label,created_at,byte_length")
    .eq("document_id", c.var.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (result.error?.code === "42703") {
    const fallback = await db
      .from("document_versions")
      .select("id,created_at,byte_length")
      .eq("document_id", c.var.id)
      .order("created_at", { ascending: false })
      .limit(100);
    assertSyncOk(fallback.error);
    return c.json({
      versions: (fallback.data ?? []).map((row) => ({ ...row, label: "Checkpoint" }))
    });
  }
  assertSyncOk(result.error);
  return c.json({ versions: result.data });
});

document.post("/versions", async (c) => {
  const grant = c.var.authorization;
  if (grant.role === "viewer" || grant.document.archived_at) throw new HTTPException(403);
  const { label } = z
    .object({ label: z.string().trim().min(1).max(100) })
    .parse(await c.req.json());
  return c.json(
    { id: await checkpoint(c.env, c.var.id, grant.document.content_epoch, grant.user.id, label) },
    201
  );
});

document.get("/versions/:version", async (c) => {
  const bytes = await downloadVersion(
    c.env,
    c.var.id,
    uuid.parse(c.req.param("version")),
    c.var.token
  );
  return new Response(bytes, {
    headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" }
  });
});

document.post("/versions/:version/restore", async (c) => {
  const grant = c.var.authorization;
  if (grant.role !== "owner" || grant.document.archived_at) throw new HTTPException(403);
  const bytes = await downloadVersion(
    c.env,
    c.var.id,
    uuid.parse(c.req.param("version")),
    c.var.token
  );
  await restoreVersion(c.env, c.var.id, grant.document.content_epoch, grant.user.id, bytes);
  return c.json({ ok: true });
});

document.post("/ai", async (c) => {
  if (c.var.authorization.role === "viewer" || c.var.authorization.document.archived_at)
    throw new HTTPException(403);
  return c.json(await generateDiagram(c.env, await c.req.json()));
});

document.post("/voice", async (c) => {
  const { user, role: permission, document: row } = c.var.authorization;
  if (permission === "viewer" || row.archived_at) throw new HTTPException(403);
  const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = c.env;
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET)
    throw new HTTPException(503, { message: "Voice is not configured." });
  const displayName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.username === "string"
        ? user.user_metadata.username
        : user.email?.split("@")[0];
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: user.id,
    name: displayName,
    ttl: 180
  });
  token.addGrant({
    room: voiceRoom(c.var.id),
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.MICROPHONE]
  });
  return c.json({ url: LIVEKIT_URL, token: await token.toJwt() });
});

base.route("/:id", document);
export { base as documents, document as documentRoutes };
