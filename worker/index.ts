import { actionLimits, type LimitedAction } from "./requestLimits";
import { DurableObject } from "cloudflare:workers";
import { Hono } from "hono";
import { Hocuspocus } from "@hocuspocus/server";
import * as Y from "yjs";
import { authRoutes } from "./auth";
import { documents } from "./documents";
import { shareRoutes } from "./share";
import { persistVersion } from "./versions";
import { access, database } from "./access";
import { z } from "zod";
import { AccessToken } from "livekit-server-sdk";
export interface Bindings {
  DOCUMENTS: DurableObjectNamespace<DocumentRoom>;
  ASSETS: Fetcher;
  SUPABASE_URL?: string;
  LIVEKIT_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  LIVEKIT_API_KEY?: string;
  LIVEKIT_API_SECRET?: string;
  APP_ORIGIN?: string;
}
// Phase-zero prototypes are available only on loopback. Production auth is a Phase 1 gate.
function local(request: Request) {
  return (
    import.meta.env.DEV &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)
  );
}
export class DocumentRoom extends DurableObject<Bindings> {
  private hocus: Hocuspocus;
  private sockets = new Set<WebSocket>();
  private accessChecks = new Map<string, Promise<Awaited<ReturnType<typeof access>>>>();
  private accessRevision = 0;
  private persistenceFailed = false;
  private frozenUntil = 0;
  private updateRows = 0;
  private updateBytes = 0;
  private checkpointScheduled = false;
  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS updates (id INTEGER PRIMARY KEY AUTOINCREMENT, data BLOB NOT NULL)"
    );
    this.hocus = new Hocuspocus({
      quiet: true,
      onAuthenticate: async ({ token, documentName, connectionConfig, requestParameters }) => {
        if (this.frozenUntil > Date.now() || this.persistenceFailed)
          throw Error("Room unavailable");
        if (requestParameters.get("room") !== documentName) throw Error("Room mismatch");
        if (requestParameters.get("prototype") === "1") {
          if (
            token !== `phase0:${documentName}:editor` &&
            token !== `phase0:${documentName}:viewer`
          )
            throw Error("Unauthorized");
          connectionConfig.readOnly = token.endsWith(":viewer");
          return;
        }
        const revision = this.accessRevision;
        const grant = await this.checkAccess(token, documentName);
        if (
          this.frozenUntil > Date.now() ||
          this.persistenceFailed ||
          revision !== this.accessRevision ||
          String(grant.document.content_epoch) !== requestParameters.get("epoch")
        )
          throw Error("Document version changed");
        connectionConfig.readOnly = grant.role === "viewer" || Boolean(grant.document.archived_at);
        return {
          token,
          revision,
          checkedAt: Date.now(),
          role: grant.role,
          epoch: grant.document.content_epoch,
          archived: grant.document.archived_at
        };
      },
      beforeHandleMessage: async ({ context, connection, documentName }) => {
        if (this.frozenUntil > Date.now() || this.persistenceFailed ||
            (context.token && context.revision !== this.accessRevision))
          throw Error("Room unavailable");
        if (!context.token || Date.now() - context.checkedAt < 15000) return;
        try {
          const grant = await this.checkAccess(context.token, documentName);
          if (
            this.frozenUntil > Date.now() ||
            this.persistenceFailed ||
            context.revision !== this.accessRevision ||
            grant.role !== context.role ||
            grant.document.archived_at !== context.archived ||
            grant.document.content_epoch !== context.epoch
          )
            throw Error("Access changed");
          context.checkedAt = Date.now();
        } catch {
          connection.close();
          throw Error("Access changed");
        }
      },
      onStateless: async ({ payload, connection }) => {
        if (!/^save:[a-f0-9-]{36}$/.test(payload)) return;
        if (this.persistenceFailed) return;
        await ctx.storage.sync();
        if (!this.persistenceFailed) connection.sendStateless(payload);
      },
      onLoadDocument: async ({ document }) => {
        this.updateRows = 0;
        this.updateBytes = 0;
        for (const row of ctx.storage.sql.exec<{ data: ArrayBuffer }>(
          "SELECT data FROM updates ORDER BY id"
        )) {
          Y.applyUpdate(document, new Uint8Array(row.data));
          if (this.updateRows++) this.updateBytes += row.data.byteLength;
        }
        return document;
      },
      onChange: async ({ update, document, connection, context, requestParameters }) => {
        if (this.persistenceFailed) return;
        try {
          ctx.storage.sql.exec("INSERT INTO updates(data) VALUES (?)", update);
          if (this.updateRows++) this.updateBytes += update.byteLength;
          if (connection && requestParameters.get("prototype") === "1") {
            const stateVector = Array.from(Y.encodeStateVector(document));
            await ctx.storage.sync();
            if (!this.persistenceFailed) connection.sendStateless(JSON.stringify({
              type: "durable-ack",
              stateVector
            }));
          }
        } catch {
          this.persistenceFailed = true;
          this.closeRoom();
          return;
        }
        if (context?.token && env.SUPABASE_SECRET_KEY && !this.checkpointScheduled) {
          this.checkpointScheduled = true;
          try {
            if (!(await ctx.storage.getAlarm())) {
              await ctx.storage.setAlarm(Date.now() + 10 * 60 * 1000);
            }
          } catch {
            this.checkpointScheduled = false;
            console.error("Could not schedule document checkpoint");
          }
        }
      },
      onStoreDocument: async ({ document }) => {
        if (this.persistenceFailed || this.frozenUntil > Date.now() ||
            (document.getConnectionsCount() && Date.now() - document.lastChangeTime < 1900) ||
            (this.updateRows < 256 && (this.updateRows < 32 || this.updateBytes < 1024 * 1024))) {
          return;
        }
        try {
          const checkpoint = Y.encodeStateAsUpdate(document);
          if (checkpoint.byteLength >= 8 * 1024 * 1024) return;
          // Keep the latest durable sequence stable for immutable backup deduplication.
          ctx.storage.transactionSync(() => {
            ctx.storage.sql.exec("UPDATE updates SET data = ? WHERE id = (SELECT max(id) FROM updates)", checkpoint);
            ctx.storage.sql.exec("DELETE FROM updates WHERE id < (SELECT max(id) FROM updates)");
          });
          this.updateRows = 1;
          this.updateBytes = 0;
        } catch {
          // The incremental log remains intact if optional compaction fails.
          console.error("Could not compact document updates");
        }
      }
    });
  }
  private async checkAccess(token: string, documentName: string) {
    const pending = this.accessChecks.get(token);
    if (pending) return pending;
    // Each room has one document. Share only in-flight checks for the same token.
    const check = access(this.env, token, documentName);
    this.accessChecks.set(token, check);
    try {
      return await check;
    } finally {
      if (this.accessChecks.get(token) === check) this.accessChecks.delete(token);
    }
  }
  private closeRoom() {
    this.accessRevision++;
    this.accessChecks.clear();
    this.hocus.closeConnections();
    for (const socket of this.sockets) {
      if (socket.readyState === WebSocket.OPEN) socket.close(1012, "Recheck document access");
    }
  }

  async alarm() {
    this.checkpointScheduled = false;
    const name = this.ctx.id.name ?? "";
    const [id, epoch] = name.split(":");
    if (!z.uuid().safeParse(id).success || !epoch || this.persistenceFailed) return;
    const result = await database(this.env)
      .schema("writerflow")
      .from("documents")
      .select("content_epoch")
      .eq("id", id)
      .maybeSingle();
    if (result.error) throw Error("Could not inspect current checkpoint epoch");
    if (String(result.data?.content_epoch) === epoch) {
      await persistVersion(
        this.env,
        id,
        Number(epoch),
        null,
        "Automatic checkpoint",
        await this.fetch(new Request("https://room.internal/snapshot", { method: "POST" }))
      );
    }
  }

  async fetch(request: Request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/share-state") {
      this.ctx.storage.sql.exec(
        "CREATE TABLE IF NOT EXISTS share_state (id INTEGER PRIMARY KEY CHECK (id = 1), enabled INTEGER NOT NULL, role TEXT NOT NULL, token TEXT, token_hash TEXT)"
      );
      if (request.method === "GET") {
        const row = this.ctx.storage.sql
          .exec<{
            enabled: number;
            role: "editor" | "viewer";
            token: string | null;
            token_hash: string | null;
          }>("SELECT enabled, role, token, token_hash FROM share_state WHERE id = 1")
          .toArray()[0];
        return Response.json(
          row
            ? {
                enabled: Boolean(row.enabled),
                role: row.role,
                token: row.token,
                tokenHash: row.token_hash
              }
            : { enabled: false, role: "viewer", token: null, tokenHash: null }
        );
      }
      if (request.method === "PUT") {
        const body = (await request.json()) as {
          enabled: boolean;
          role: "editor" | "viewer";
          token: string | null;
          tokenHash: string | null;
        };
        this.ctx.storage.sql.exec(
          "INSERT OR REPLACE INTO share_state (id, enabled, role, token, token_hash) VALUES (1, ?, ?, ?, ?)",
          body.enabled ? 1 : 0,
          body.role,
          body.token,
          body.tokenHash
        );
        return new Response(null, { status: 204 });
      }
    }
    if (pathname === "/share-guests") {
      this.ctx.storage.sql.exec(
        "CREATE TABLE IF NOT EXISTS share_guests (user_id TEXT PRIMARY KEY, token_hash TEXT NOT NULL)"
      );
      if (request.method === "GET") {
        const userIds = this.ctx.storage.sql
          .exec<{ user_id: string }>("SELECT user_id FROM share_guests")
          .toArray()
          .map((row) => row.user_id);
        return Response.json({ userIds });
      }
      if (request.method === "POST") {
        const body = (await request.json()) as { userId: string; tokenHash: string };
        this.ctx.storage.sql.exec(
          "INSERT OR REPLACE INTO share_guests (user_id, token_hash) VALUES (?, ?)",
          body.userId,
          body.tokenHash
        );
        return new Response(null, { status: 204 });
      }
      if (request.method === "DELETE") {
        const userIds = this.ctx.storage.sql
          .exec<{ user_id: string }>("SELECT user_id FROM share_guests")
          .toArray()
          .map((row) => row.user_id);
        this.ctx.storage.sql.exec("DELETE FROM share_guests");
        return Response.json({ userIds });
      }
    }
    const action = pathname.replace(/^\/action-limit\//, "");
    if (request.method === "POST" && pathname.startsWith("/action-limit/") &&
        Object.hasOwn(actionLimits, action)) {
      const { count, windowMs } = actionLimits[action as LimitedAction];
      const sql = this.ctx.storage.sql;
      sql.exec("CREATE TABLE IF NOT EXISTS action_window (id INTEGER PRIMARY KEY, started INTEGER, requests INTEGER)");
      const now = Date.now();
      const allowed = this.ctx.storage.transactionSync(() => {
        const current = sql.exec<{ started: number; requests: number }>(
          "SELECT started, requests FROM action_window WHERE id = 1"
        ).toArray()[0];
        if (!current || now - current.started >= windowMs) {
          sql.exec("INSERT OR REPLACE INTO action_window VALUES (1, ?, 1)", now);
        } else if (current.requests >= count) {
          return Math.ceil((current.started + windowMs - now) / 1000);
        } else {
          sql.exec("UPDATE action_window SET requests = requests + 1 WHERE id = 1");
        }
        return 0;
      });
      return allowed
        ? new Response(null, { status: 429, headers: { "Retry-After": String(allowed) } })
        : new Response(null, { status: 204 });
    }
    if (pathname === "/auth-limit" && request.method === "POST") {
      this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS auth_attempts (time INTEGER NOT NULL)");
      const now = Date.now();
      this.ctx.storage.sql.exec("DELETE FROM auth_attempts WHERE time < ?", now - 600000);
      const count = this.ctx.storage.sql.exec<{ n: number }>("SELECT count(*) AS n FROM auth_attempts").one().n;
      if (count >= 12) return new Response(null, { status: 429 });
      this.ctx.storage.sql.exec("INSERT INTO auth_attempts(time) VALUES (?)", now);
      return new Response(null, { status: 204 });
    }
    if (request.method === "POST" && pathname === "/invalidate") {
      this.closeRoom();
      return new Response(null, { status: 204 });
    }
    if (request.method === "POST" && pathname === "/seed") {
      const data = await request.arrayBuffer();
      if (data.byteLength > 8388608) return new Response(null, { status: 413 });
      const inserted = this.ctx.storage.transactionSync(() => {
        if (this.ctx.storage.sql.exec("SELECT id FROM updates LIMIT 1").toArray().length)
          return false;
        this.ctx.storage.sql.exec("INSERT INTO updates(data) VALUES (?)", data);
        return true;
      });
      await this.ctx.storage.sync();
      return new Response(null, { status: inserted ? 204 : 409 });
    }
    if (request.method === "POST" && ["/snapshot", "/freeze"].includes(pathname)) {
      if (this.frozenUntil > Date.now() || this.persistenceFailed)
        return new Response(null, { status: 409 });
      if (pathname === "/freeze") {
        this.frozenUntil = Date.now() + 90000;
        this.closeRoom();
      }
      const snapshot = new Y.Doc();
      let sequence = 0;
      try {
        for (const row of this.ctx.storage.sql.exec<{ id: number; data: ArrayBuffer }>(
          "SELECT id,data FROM updates ORDER BY id"
        )) {
          sequence = row.id;
          Y.applyUpdate(snapshot, new Uint8Array(row.data));
        }
        return new Response(new Uint8Array(Y.encodeStateAsUpdate(snapshot)).buffer, {
          headers: { "X-Sequence": String(sequence) }
        });
      } finally {
        snapshot.destroy();
      }
    }
    if (request.method === "POST" && pathname === "/unfreeze") {
      this.frozenUntil = 0;
      return new Response(null, { status: 204 });
    }
    if (request.headers.get("Upgrade") !== "websocket")
      return Response.json({ durableObject: true });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    this.sockets.add(server);
    const requestUrl = new URL(request.url);
    requestUrl.searchParams.set("room", requestUrl.pathname.split("/").pop()!);
    const connection = this.hocus.handleConnection(server, new Request(requestUrl, request));
    let frames = Promise.resolve();
    server.addEventListener("message", (event) => {
      const data: unknown = event.data;
      frames = frames
        .then(async () => {
          if (!this.sockets.has(server) || server.readyState !== WebSocket.OPEN) return;
          if (data instanceof ArrayBuffer) connection.handleMessage(new Uint8Array(data));
          else if (data instanceof Blob) {
            const bytes = await data.arrayBuffer();
            if (server.readyState === WebSocket.OPEN) connection.handleMessage(new Uint8Array(bytes));
          }
        })
        .catch(() => {
          if (server.readyState === WebSocket.OPEN) server.close(1011, "Collaboration frame failed");
        });
    });
    server.addEventListener("close", (event) => {
      this.sockets.delete(server);
      connection.handleClose({ code: event.code, reason: event.reason });
    });
    return new Response(null, { status: 101, webSocket: client });
  }
}
const app = new Hono<{ Bindings: Bindings }>();
app.use("/api/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});
app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    phase: 1,
    runtime: "workerd",
    supabaseConfigured: Boolean(c.env.SUPABASE_URL),
    voiceConfigured: Boolean(c.env.LIVEKIT_URL)
  })
);
app.get("/api/prototypes/voice", async (c) => {
  if (!local(c.req.raw)) return c.notFound();
  const token = new AccessToken("dummy-api-key", "dummy-secret-at-least-32-characters", {
    identity: "phase0-user",
    ttl: 60
  });
  token.addGrant({
    room: "writerflow:phase0",
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishSources: [2]
  });
  return c.json({ token: await token.toJwt() });
});
app.route("/api/auth", authRoutes);
app.route("/api/share", shareRoutes);
app.route("/api/documents", documents);
app.get("/collab/:id", (c) => {
  const id = c.req.param("id");
  const url = new URL(c.req.url);
  url.searchParams.delete("prototype");
  if (!z.uuid().safeParse(id).success) {
    if (!local(c.req.raw) || !/^[a-z0-9-]+$/.test(id)) return c.notFound();
    url.searchParams.set("prototype", "1");
    return c.env.DOCUMENTS.getByName(id).fetch(new Request(url, c.req.raw));
  }
  const epoch = url.searchParams.get("epoch");
  if (!epoch || !/^[1-9][0-9]{0,14}$/.test(epoch) || c.req.header("Upgrade") !== "websocket")
    return c.notFound();
  const origin = c.req.header("Origin");
  if (!import.meta.env.DEV && origin && origin !== url.origin)
    return c.text("Forbidden", 403);
  return c.env.DOCUMENTS.getByName(`${id}:${epoch}`).fetch(new Request(url, c.req.raw));
});
app.get("/api/prototypes/durable", (c) => {
  if (!local(c.req.raw)) return c.notFound();
  return c.env.DOCUMENTS.getByName("diagnostics").fetch(c.req.raw);
});
export default app;
