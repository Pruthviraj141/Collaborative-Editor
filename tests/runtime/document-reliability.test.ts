/// <reference types="@cloudflare/vitest-plugin/types" />
import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { afterEach, expect, test, vi } from "vitest";
import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import * as Y from "yjs";
import app, { type Bindings } from "../../worker/index";

const bindings = env as unknown as Bindings;

function socketClient(stub: DurableObjectStub, doc: Y.Doc, room: string, role: "editor" | "viewer") {
  class LocalSocket extends EventTarget {
    static readonly OPEN = 1;
    readyState = 0;
    private socket?: WebSocket;

    constructor(url: string) {
      super();
      void stub.fetch(new Request(url, { headers: { Upgrade: "websocket" } }))
        .then((response) => {
          if (!response.webSocket) throw Error("Room did not upgrade");
          this.socket = response.webSocket;
          if (this.readyState === 3) { this.socket.close(1000); return; }
          this.socket.binaryType = "arraybuffer";
          this.socket.accept();
          this.socket.addEventListener("message", (event) => {
            this.dispatchEvent(new MessageEvent("message", { data: event.data }));
          });
          this.socket.addEventListener("close", (event) => {
            this.readyState = 3;
            this.dispatchEvent(new CloseEvent("close", { code: event.code, reason: event.reason }));
          });
          this.readyState = 1;
          this.dispatchEvent(new Event("open"));
        })
        .catch(() => this.dispatchEvent(new Event("error")));
    }

    send(message: ArrayBuffer) { this.socket?.send(message); }
    close() { this.readyState = 3; this.socket?.close(1000); }
  }

  const transport = new HocuspocusProviderWebsocket({
    url: `https://room.test/collab/${room}?prototype=1`,
    WebSocketPolyfill: LocalSocket,
    autoConnect: false,
    maxAttempts: 1
  });
  const provider = new HocuspocusProvider({
    websocketProvider: transport,
    document: doc,
    name: room,
    token: `phase0:${room}:${role}`
  });
  provider.attach();
  void transport.connect().catch(() => undefined);
  return {
    provider,
    destroy: () => { provider.destroy(); transport.destroy(); }
  };
}

test("viewer is read-only and offline edits converge after reconnect", async () => {
  const room = `test-${crypto.randomUUID()}`;
  const stub = bindings.DOCUMENTS.getByName(room);
  const writer = new Y.Doc();
  const reader = new Y.Doc();
  const a = socketClient(stub, writer, room, "editor");
  const b = socketClient(stub, reader, room, "viewer");
  let reconnect: ReturnType<typeof socketClient> | undefined;
  try {
    await vi.waitFor(() => expect(a.provider.isSynced && b.provider.isSynced).toBe(true));
    expect(b.provider.authorizedScope).toBe("readonly");
    writer.getText("content").insert(0, "Saved");
    await vi.waitFor(() => expect(reader.getText("content").toString()).toBe("Saved"));
    reader.getText("content").insert(0, "Read-only local change");
    a.destroy();
    writer.getText("content").insert(5, " and reconnected");
    reconnect = socketClient(stub, writer, room, "editor");
    await vi.waitFor(() => expect(reader.getText("content").toString()).toContain("Saved and reconnected"));
    expect(writer.getText("content").toString()).toBe("Saved and reconnected");
  } finally {
    if (!reconnect) a.destroy();
    reconnect?.destroy();
    b.destroy();
    writer.destroy();
    reader.destroy();
  }
});

afterEach(() => vi.restoreAllMocks());

function fixture() {
  const id = crypto.randomUUID();
  const owner = crypto.randomUUID();
  const guest = crypto.randomUUID();
  let epoch = 1;
  let member = true;
  const config = {
    ...bindings,
    SUPABASE_URL: "https://fixture.writerflow.test",
    SUPABASE_PUBLISHABLE_KEY: "fixture-public",
    SUPABASE_SECRET_KEY: "fixture-private",
    LIVEKIT_URL: undefined
  };
  function request(path: string, method = "GET", body?: unknown, token = owner) {
    return app.fetch(new Request(`https://writerflow.test/api/documents/${id}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    }), config);
  }
  return {
    id, owner, guest, request,
    document: () => ({ id, owner_id: owner, content_epoch: epoch, archived_at: null, title: "Fixture" }),
    get epoch() { return epoch; },
    set epoch(value: number) { epoch = value; },
    get member() { return member; },
    set member(value: boolean) { member = value; },
    async shareGuest(hash: string) {
      const share = bindings.DOCUMENTS.getByName(`share:${id}`);
      await share.fetch("https://room.internal/share-state", {
        method: "PUT",
        body: JSON.stringify({ enabled: true, role: "editor", token: "fixture-share-link", tokenHash: hash })
      });
      await share.fetch("https://room.internal/share-guests", {
        method: "POST", body: JSON.stringify({ userId: guest, tokenHash: hash })
      });
    }
  };
}

test("disabling a share link clears guest access and invalidates the active room", async () => {
  const data = fixture();
  await data.shareGuest("fixture-hash");
  const stub = bindings.DOCUMENTS.getByName(`${data.id}:1`);
  const room = crypto.randomUUID();
  const doc = new Y.Doc();
  const client = socketClient(stub, doc, room, "editor");
  let closed = false;
  client.provider.on("close", () => { closed = true; });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    if (pathname === "/auth/v1/user") {
      return Response.json({ id: request.headers.get("Authorization")?.slice(7) });
    }
    if (pathname === "/rest/v1/documents") return Response.json(data.document());
    if (pathname === "/rest/v1/document_invites" && request.method === "DELETE") return new Response(null, { status: 204 });
    if (pathname === "/rest/v1/document_members" && request.method === "DELETE") {
      data.member = false;
      return new Response(null, { status: 204 });
    }
    if (pathname === "/rest/v1/document_members") return Response.json(data.member ? { role: "editor" } : null);
    throw Error(`Unexpected test fetch: ${pathname}`);
  });
  try {
    await vi.waitFor(() => expect(client.provider.isSynced).toBe(true));
    expect((await data.request("", "GET", undefined, data.guest)).status).toBe(200);
    const result = await data.request("/share", "PUT", { enabled: false, role: "editor" });
    expect(await result.json()).toMatchObject({ enabled: false, guestCount: 0 });
    await vi.waitFor(() => expect(closed).toBe(true));
    expect((await data.request("", "GET", undefined, data.guest)).status).toBe(404);
  } finally {
    client.destroy();
    doc.destroy();
  }
});

function update(text: string) {
  const doc = new Y.Doc();
  doc.getText("content").insert(0, text);
  const bytes = new Uint8Array(Y.encodeStateAsUpdate(doc)).buffer;
  doc.destroy();
  return bytes;
}

test("restoring a checkpoint creates a new epoch and backs up the previous content", async () => {
  const data = fixture();
  const old = bindings.DOCUMENTS.getByName(`${data.id}:1`);
  await old.fetch("https://room.internal/seed", { method: "POST", body: update("Before restore") });
  const checkpointId = crypto.randomUUID();
  const bytes = update("Restored checkpoint");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const checksum = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  let backup: ArrayBuffer | undefined;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === "/auth/v1/user") return Response.json({ id: data.owner });
    if (pathname === "/rest/v1/documents" && request.method === "PATCH") {
      expect(searchParams.get("content_epoch")).toBe("eq.1");
      data.epoch = (await request.json<{ content_epoch: number }>()).content_epoch;
      return Response.json({ id: data.id });
    }
    if (pathname === "/rest/v1/documents") return Response.json(data.document());
    if (pathname === "/rest/v1/document_versions" && request.method === "POST") {
      expect(await request.json()).toMatchObject({ label: "Before restore", content_epoch: 1 });
      return new Response(null, { status: 201 });
    }
    if (pathname === "/rest/v1/document_versions") {
      return Response.json(searchParams.has("id") ? {
        checksum, byte_length: bytes.byteLength, storage_path: "fixture.yjs"
      } : null);
    }
    if (pathname.startsWith("/storage/v1/object/") && request.method === "POST") {
      backup = await request.arrayBuffer();
      return Response.json({ Key: "backup.yjs" });
    }
    if (pathname.startsWith("/storage/v1/object/") && request.method === "GET") return new Response(bytes);
    throw Error(`Unexpected test fetch: ${pathname}`);
  });
  expect((await data.request(`/versions/${checkpointId}/restore`, "POST")).status).toBe(200);
  expect(data.epoch).toBeGreaterThan(1);
  const snapshot = await bindings.DOCUMENTS.getByName(`${data.id}:${data.epoch}`).fetch(
    "https://room.internal/snapshot", { method: "POST" }
  );
  const restored = new Y.Doc();
  const prior = new Y.Doc();
  try {
    Y.applyUpdate(restored, new Uint8Array(await snapshot.arrayBuffer()));
    expect(restored.getText("content").toString()).toBe("Restored checkpoint");
    expect(backup).toBeDefined();
    Y.applyUpdate(prior, new Uint8Array(backup!));
    expect(prior.getText("content").toString()).toBe("Before restore");
  } finally { restored.destroy(); prior.destroy(); }
});

test("the durable limiter rejects requests beyond its window", async () => {
  const stub = bindings.DOCUMENTS.getByName(`limit-test:${crypto.randomUUID()}`);
  const results = await Promise.all(Array.from({ length: 9 }, () =>
    stub.fetch("https://room.internal/action-limit/ai", { method: "POST" })
  ));
  expect(results.map((response) => response.status).sort()).toEqual([...Array(8).fill(204), 429]);
  expect(results.find((response) => response.status === 429)?.headers.get("Retry-After")).toBeTruthy();
});

test("compaction keeps the latest durable sequence and content", async () => {
  const name = `compact-test-${crypto.randomUUID()}`;
  const stub = bindings.DOCUMENTS.getByName(name);
  const seeded = new Y.Doc();
  const updates: Uint8Array[] = [];
  seeded.on("update", (bytes: Uint8Array) => updates.push(bytes));
  for (let i = 0; i < 256; i++) seeded.getText("content").insert(i, "x");
  seeded.destroy();
  await runInDurableObject(stub, (_room, state) => {
    state.storage.transactionSync(() => {
      for (const bytes of updates) state.storage.sql.exec("INSERT INTO updates(data) VALUES (?)", bytes);
    });
  });
  const doc = new Y.Doc();
  const client = socketClient(stub, doc, name, "editor");
  try {
    await vi.waitFor(() => expect(doc.getText("content").length).toBe(256));
    doc.getText("content").insert(256, "!");
    await vi.waitFor(async () => {
      const rows = await runInDurableObject(stub, (_room, state) =>
        state.storage.sql.exec<{ id: number }>("SELECT id FROM updates").toArray()
      );
      expect(rows).toEqual([{ id: 257 }]);
    }, { timeout: 6000, interval: 200 });
    const response = await stub.fetch("https://room.internal/snapshot", { method: "POST" });
    expect(response.headers.get("X-Sequence")).toBe("257");
    const restored = new Y.Doc();
    try {
      Y.applyUpdate(restored, new Uint8Array(await response.arrayBuffer()));
      expect(restored.getText("content").toString()).toBe("x".repeat(256) + "!");
    } finally {
      restored.destroy();
    }
  } finally {
    client.destroy();
    doc.destroy();
  }
});
