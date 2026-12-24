import { HTTPException } from "hono/http-exception";
import type { Bindings } from "./index";
import { database } from "./access";

const bucket = "writerflow-versions";
const maximum = 8 * 1024 * 1024;
const roomFor = (env: Bindings, id: string, epoch: number) =>
  env.DOCUMENTS.getByName(`${id}:${epoch}`);
const roomRequest = (room: ReturnType<typeof roomFor>, action: string, body?: ArrayBuffer) =>
  room.fetch(`https://room.internal/${action}`, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(15000)
  });

async function checksum(data: ArrayBuffer) {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function persistVersion(
  env: Bindings,
  id: string,
  epoch: number,
  user: string | null,
  label: string,
  response: Response
) {
  if (!response.ok)
    throw new HTTPException(409, { message: "The current document state is unavailable." });
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > maximum)
    throw new HTTPException(413, { message: "The document exceeds the checkpoint size limit." });
  const sequence = Number(response.headers.get("X-Sequence"));
  const db = database(env);
  const table = db.schema("writerflow").from("document_versions");
  const previous = await table
    .select("id")
    .eq("document_id", id)
    .eq("content_epoch", epoch)
    .eq("durable_sequence", sequence)
    .maybeSingle();
  if (previous.error) throw new HTTPException(503, { message: "Version metadata is unavailable." });
  if (previous.data) return previous.data.id as string;
  const version = crypto.randomUUID();
  const path = `${id}/${version}.yjs`;
  const storage = db.storage.from(bucket);
  const uploaded = await storage.upload(path, bytes, { contentType: "application/octet-stream" });
  if (uploaded.error) throw new HTTPException(503, { message: "Checkpoint upload failed." });
  let inserted = await table.insert({
    id: version,
    document_id: id,
    content_epoch: epoch,
    durable_sequence: sequence,
    storage_path: path,
    checksum: await checksum(bytes),
    byte_length: bytes.byteLength,
    label,
    created_by: user
  });
  if (inserted.error?.code === "42703") {
    inserted = await table.insert({
      id: version,
      document_id: id,
      content_epoch: epoch,
      durable_sequence: sequence,
      storage_path: path,
      checksum: await checksum(bytes),
      byte_length: bytes.byteLength,
      created_by: user
    });
  }
  if (inserted.error) {
    await storage.remove([path]);
    throw new HTTPException(503, { message: "Could not register checkpoint." });
  }
  return version;
}

export async function checkpoint(
  env: Bindings,
  id: string,
  epoch: number,
  user: string | null,
  label: string
) {
  return persistVersion(
    env,
    id,
    epoch,
    user,
    label,
    await roomRequest(roomFor(env, id, epoch), "snapshot")
  );
}

export async function downloadVersion(env: Bindings, id: string, version: string, token: string) {
  const db = database(env, token);
  const entry = await db
    .schema("writerflow")
    .from("document_versions")
    .select("storage_path,checksum,byte_length")
    .eq("id", version)
    .eq("document_id", id)
    .maybeSingle();
  if (!entry.data || entry.error)
    throw new HTTPException(404, { message: "Checkpoint unavailable." });
  const stored = await db.storage.from(bucket).download(entry.data.storage_path);
  if (
    !stored.data ||
    stored.error ||
    stored.data.size !== entry.data.byte_length ||
    stored.data.size > maximum
  )
    throw new HTTPException(503, { message: "Checkpoint could not be read." });
  const bytes = await stored.data.arrayBuffer();
  if ((await checksum(bytes)) !== entry.data.checksum)
    throw new HTTPException(503, { message: "Checkpoint failed its integrity check." });
  return bytes;
}

export async function restoreVersion(
  env: Bindings,
  id: string,
  epoch: number,
  user: string,
  bytes: ArrayBuffer
) {
  const old = roomFor(env, id, epoch);
  const current = await roomRequest(old, "freeze");
  if (!current.ok)
    throw new HTTPException(409, { message: "Another restore is running. Try again shortly." });
  try {
    await persistVersion(env, id, epoch, user, "Before restore", current);
    const nextEpoch = Date.now() * 100 + (crypto.getRandomValues(new Uint8Array(1))[0] % 100);
    const seeded = await roomRequest(roomFor(env, id, nextEpoch), "seed", bytes);
    if (!seeded.ok)
      throw new HTTPException(409, { message: "Could not initialize the restored document." });
    const result = await database(env)
      .schema("writerflow")
      .from("documents")
      .update({ content_epoch: nextEpoch })
      .eq("id", id)
      .eq("owner_id", user)
      .eq("content_epoch", epoch)
      .select("id")
      .maybeSingle();
    if (!result.data || result.error)
      throw new HTTPException(409, {
        message: "The document has changed. Reopen it before restoring."
      });
  } finally {
    await roomRequest(old, "unfreeze").catch(() => undefined);
  }
}
