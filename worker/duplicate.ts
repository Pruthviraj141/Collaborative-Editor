import { HTTPException } from "hono/http-exception";
import * as Y from "yjs";
import { database } from "./access";
import type { Bindings } from "./index";

export async function duplicateDocument(
  env: Bindings,
  token: string,
  id: string,
  epoch: number,
  owner: string,
  title: string
) {
  const source = env.DOCUMENTS.getByName(`${id}:${epoch}`);
  const snapshot = await source.fetch("https://room.internal/snapshot", { method: "POST" });
  if (!snapshot.ok)
    throw new HTTPException(409, { message: "Save the document before duplicating it." });
  const data = await snapshot.arrayBuffer();
  if (data.byteLength > 8388608)
    throw new HTTPException(413, { message: "This document is too large to duplicate." });
  const db = database(env);
  const schema = db.schema("writerflow");
  const storage = db.storage.from("writerflow-assets");
  const target = crypto.randomUUID();
  const files: string[] = [];
  const clone = new Y.Doc();
  let created = false;
  try {
    Y.applyUpdate(clone, new Uint8Array(data));
    const images = new Map<string, Y.XmlElement[]>();
    const walker = clone
      .getXmlFragment("default")
      .createTreeWalker((node) => node instanceof Y.XmlElement && node.nodeName === "assetImage");
    for (const node of walker) {
      if (!(node instanceof Y.XmlElement)) continue;
      const asset = node.getAttribute("assetId");
      if (typeof asset !== "string") continue;
      images.set(asset, [...(images.get(asset) ?? []), node]);
    }
    if (images.size > 40)
      throw new HTTPException(413, { message: "This document has too many images to duplicate." });
    const inserted = await database(env, token)
      .schema("writerflow")
      .from("documents")
      .insert({ id: target, owner_id: owner, title: `${title.slice(0, 170)} copy` });
    if (inserted.error) throw Error("Document creation failed");
    created = true;
    for (const [assetId, nodes] of images) {
      const registered = await schema
        .from("document_assets")
        .select("storage_path,mime_type,byte_length")
        .eq("document_id", id)
        .eq("id", assetId)
        .single();
      if (!registered.data || registered.error) throw Error("Image unavailable");
      const newAsset = crypto.randomUUID();
      const path = `${target}/${newAsset}.${registered.data.storage_path.split(".").pop()}`;
      const copied = await storage.copy(registered.data.storage_path, path);
      if (copied.error) throw Error("Image copy failed");
      files.push(path);
      const metadata = await schema.from("document_assets").insert({
        id: newAsset,
        document_id: target,
        storage_path: path,
        mime_type: registered.data.mime_type,
        byte_length: registered.data.byte_length,
        created_by: owner
      });
      if (metadata.error) throw Error("Image registration failed");
      clone.transact(() => nodes.forEach((node) => node.setAttribute("assetId", newAsset)));
    }
    const room = env.DOCUMENTS.getByName(`${target}:1`);
    const seeded = await room.fetch("https://room.internal/seed", {
      method: "POST",
      body: new Uint8Array(Y.encodeStateAsUpdate(clone)).buffer
    });
    if (!seeded.ok) throw Error("Document initialization failed");
    return target;
  } catch (error) {
    if (files.length) await storage.remove(files).catch(() => undefined);
    if (created) await schema.from("documents").delete().eq("id", target);
    if (error instanceof HTTPException) throw error;
    throw new HTTPException(503, { message: "Could not duplicate the document and its images." });
  } finally {
    clone.destroy();
  }
}
