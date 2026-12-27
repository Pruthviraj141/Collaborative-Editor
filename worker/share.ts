import { limitAction, readBoundedJson } from "./requestLimits";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { database, digest, identity, isGuestUser } from "./access";
import { invalidateDocumentAccess } from "./documents";
import type { Bindings } from "./index";

const shareRoleSchema = z.enum(["editor", "viewer"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const LINK_INVITE_EMAIL = "link:active@share.writerflow.invalid";

const GUEST_ADJECTIVES = [
  "Amber",
  "Cedar",
  "Coral",
  "Dusk",
  "Fern",
  "Harbor",
  "Linen",
  "Maple",
  "Mist",
  "Pebble",
  "Pine",
  "River",
  "Sage",
  "Slate",
  "Teal",
  "Willow"
];

const GUEST_NOUNS = [
  "Badger",
  "Crane",
  "Finch",
  "Fox",
  "Heron",
  "Jay",
  "Lark",
  "Lynx",
  "Otter",
  "Owl",
  "Robin",
  "Swift",
  "Tern",
  "Wren"
];

const GUEST_COLORS = [
  "#0f766e",
  "#0369a1",
  "#7c3aed",
  "#b45309",
  "#be123c",
  "#15803d",
  "#4338ca",
  "#0e7490"
];

function randomChoice<T>(items: readonly T[]): T {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return items[random[0]! % items.length]!;
}

function generateShareToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function isLoopbackHost(hostname: string) {
  return LOOPBACK_HOSTS.has(hostname.replace(/^\[|\]$/g, "").toLowerCase());
}

export function resolveShareOrigin(request: Request, env: Bindings) {
  const reqUrl = new URL(request.url);
  // Production uses the Worker request URL. Forwarded headers support local tunnels.
  if (!import.meta.env.DEV) {
    return { origin: reqUrl.origin, isLoopback: isLoopbackHost(reqUrl.hostname) };
  }
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || request.headers.get("host") || reqUrl.host;
  const requestProto = (forwardedProto || reqUrl.protocol.replace(":", "")).replace(/:$/, "");
  const requestHostname = requestHost.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");

  if (!isLoopbackHost(requestHostname)) {
    return { origin: `${requestProto}://${requestHost}`, isLoopback: false };
  }
  if (env.APP_ORIGIN) {
    try {
      const configured = new URL(env.APP_ORIGIN);
      if (!isLoopbackHost(configured.hostname)) {
        return { origin: configured.origin, isLoopback: false };
      }
    } catch {
      // ignore invalid APP_ORIGIN
    }
  }
  return { origin: reqUrl.origin, isLoopback: true };
}

type ShareState = {
  enabled: boolean;
  role: "editor" | "viewer";
  token: string | null;
  tokenHash: string | null;
};

async function getShareState(env: Bindings, documentId: string): Promise<ShareState> {
  const response = await env.DOCUMENTS.getByName(`share:${documentId}`).fetch(
    "https://room.internal/share-state"
  );
  if (!response.ok) throw new HTTPException(503, { message: "Share settings unavailable." });
  return response.json<ShareState>();
}

async function putShareState(env: Bindings, documentId: string, state: ShareState) {
  const response = await env.DOCUMENTS.getByName(`share:${documentId}`).fetch(
    "https://room.internal/share-state",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    }
  );
  if (!response.ok) throw new HTTPException(503, { message: "Could not save share settings." });
}

async function recordShareGuest(
  env: Bindings,
  documentId: string,
  userId: string,
  tokenHash: string
) {
  await env.DOCUMENTS.getByName(`share:${documentId}`).fetch(
    "https://room.internal/share-guests",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, tokenHash })
    }
  );
}

async function listShareGuests(env: Bindings, documentId: string): Promise<string[]> {
  const response = await env.DOCUMENTS.getByName(`share:${documentId}`).fetch(
    "https://room.internal/share-guests"
  );
  if (!response.ok) return [];
  const data = (await response.json()) as { userIds?: string[] };
  return data.userIds ?? [];
}

async function clearShareGuests(env: Bindings, documentId: string): Promise<string[]> {
  const response = await env.DOCUMENTS.getByName(`share:${documentId}`).fetch(
    "https://room.internal/share-guests",
    { method: "DELETE" }
  );
  if (!response.ok) return [];
  const data = (await response.json()) as { userIds?: string[] };
  return data.userIds ?? [];
}

async function revokeAllLinkGuests(env: Bindings, documentId: string, epoch: number) {
  const guestIds = await clearShareGuests(env, documentId);
  if (guestIds.length) {
    const db = database(env).schema("writerflow");
    await db
      .from("document_members")
      .delete()
      .eq("document_id", documentId)
      .in("user_id", guestIds);
    await Promise.allSettled(
      guestIds.map((uid) => invalidateDocumentAccess(env, documentId, epoch, uid))
    );
  }
}

export async function getOwnerShareSettings(
  env: Bindings,
  request: Request,
  documentId: string
) {
  const state = await getShareState(env, documentId);
  const { origin, isLoopback } = resolveShareOrigin(request, env);
  const guests = await listShareGuests(env, documentId);
  return {
    enabled: state.enabled,
    role: state.role,
    url: state.enabled && state.token ? `${origin}/s/${state.token}` : null,
    isLoopback,
    guestCount: guests.length
  };
}

export async function updateOwnerShareSettings(
  env: Bindings,
  request: Request,
  documentId: string,
  ownerId: string,
  epoch: number,
  body: unknown
) {
  const input = z
    .object({
      enabled: z.boolean(),
      role: shareRoleSchema.default("viewer"),
      regenerate: z.boolean().optional()
    })
    .parse(body);

  const db = database(env).schema("writerflow");
  const current = await getShareState(env, documentId);

  if (!input.enabled) {
    await db
      .from("document_invites")
      .delete()
      .eq("document_id", documentId)
      .eq("email", LINK_INVITE_EMAIL);
    await putShareState(env, documentId, {
      enabled: false,
      role: input.role,
      token: null,
      tokenHash: null
    });
    await revokeAllLinkGuests(env, documentId, epoch);
    return getOwnerShareSettings(env, request, documentId);
  }

  const needsNewToken = !current.enabled || !current.token || !current.tokenHash || input.regenerate;
  if (needsNewToken) {
    if (current.enabled) {
      await revokeAllLinkGuests(env, documentId, epoch);
    }
    const token = generateShareToken();
    const tokenHash = await digest(token);
    await db
      .from("document_invites")
      .delete()
      .eq("document_id", documentId)
      .eq("email", LINK_INVITE_EMAIL);
    const inserted = await db.from("document_invites").insert({
      document_id: documentId,
      email: LINK_INVITE_EMAIL,
      role: input.role,
      token_hash: tokenHash,
      created_by: ownerId,
      expires_at: new Date(Date.now() + 365 * 86400_000).toISOString()
    });
    if (inserted.error) {
      throw new HTTPException(503, { message: "Could not create share link." });
    }
    await putShareState(env, documentId, {
      enabled: true,
      role: input.role,
      token,
      tokenHash
    });
    return getOwnerShareSettings(env, request, documentId);
  }

  // Only updating role on an active link
  if (current.role !== input.role) {
    await db
      .from("document_invites")
      .update({ role: input.role })
      .eq("document_id", documentId)
      .eq("token_hash", current.tokenHash!);
    await putShareState(env, documentId, {
      ...current,
      role: input.role
    });
    const guestIds = await listShareGuests(env, documentId);
    if (guestIds.length) {
      await db
        .from("document_members")
        .update({ role: input.role })
        .eq("document_id", documentId)
        .in("user_id", guestIds);
      await Promise.allSettled(
        guestIds.map((uid) =>
          invalidateDocumentAccess(
            env,
            documentId,
            epoch,
            input.role === "viewer" ? uid : undefined
          )
        )
      );
    }
  }
  return getOwnerShareSettings(env, request, documentId);
}

const publicShareRoutes = new Hono<{ Bindings: Bindings }>();

publicShareRoutes.post("/redeem", async (c) => {
  const env = c.env;
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY) {
    throw new HTTPException(503, { message: "Sharing is unavailable." });
  }
  const input = z.object({ token: z.string().trim().min(16).max(128) })
    .safeParse(await readBoundedJson(c.req.raw, 1024));
  if (!input.success) return c.json({ error: "This share link is invalid." }, 400);
  await limitAction(env, "guest-join", c.req.header("CF-Connecting-IP") ?? "local");
  const { token } = input.data;

  const tokenHash = await digest(token);
  const db = database(env).schema("writerflow");
  const invite = await db
    .from("document_invites")
    .select("document_id,role,expires_at,accepted_at,email")
    .eq("token_hash", tokenHash)
    .eq("email", LINK_INVITE_EMAIL)
    .maybeSingle();

  if (
    invite.error ||
    !invite.data ||
    invite.data.accepted_at !== null ||
    new Date(invite.data.expires_at).getTime() <= Date.now()
  ) {
    throw new HTTPException(403, { message: "This share link is invalid or has been disabled." });
  }

  const documentId = invite.data.document_id as string;

  const doc = await db
    .from("documents")
    .select("id,owner_id,archived_at,content_epoch")
    .eq("id", documentId)
    .maybeSingle();
  if (doc.error || !doc.data || doc.data.archived_at) {
    throw new HTTPException(404, { message: "This shared document is unavailable." });
  }

  const state = await getShareState(env, documentId);
  if (!state.enabled || state.tokenHash !== tokenHash) {
    throw new HTTPException(403, { message: "This share link has been disabled." });
  }

  const authHeader = c.req.header("Authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (bearer) {
    try {
      const existingUser = await identity(env, bearer);
      if (doc.data.owner_id === existingUser.id) {
        return c.json({ documentId, role: "owner", existingSession: true });
      }
      const existingMember = await db
        .from("document_members")
        .select("role")
        .eq("document_id", documentId)
        .eq("user_id", existingUser.id)
        .maybeSingle();

      if (isGuestUser(existingUser)) {
        if (!existingMember.data) {
          await db.from("document_members").insert({
            document_id: documentId,
            user_id: existingUser.id,
            role: state.role
          });
        } else if (existingMember.data.role !== state.role) {
          await db
            .from("document_members")
            .update({ role: state.role })
            .eq("document_id", documentId)
            .eq("user_id", existingUser.id);
        }
        await recordShareGuest(env, documentId, existingUser.id, tokenHash);
        const guestName =
          typeof existingUser.user_metadata?.display_name === "string"
            ? existingUser.user_metadata.display_name
            : "Guest";
        const guestColor =
          typeof existingUser.user_metadata?.color === "string"
            ? existingUser.user_metadata.color
            : "#0f766e";
        return c.json({
          documentId,
          role: state.role,
          existingSession: true,
          guestName,
          guestColor
        });
      }

      // Signed-in registered user opening a share link
      const currentRole = existingMember.data?.role as "editor" | "viewer" | undefined;
      if (!currentRole) {
        await db.from("document_members").insert({
          document_id: documentId,
          user_id: existingUser.id,
          role: state.role
        });
        await recordShareGuest(env, documentId, existingUser.id, tokenHash);
        return c.json({ documentId, role: state.role, existingSession: true });
      }
      const effectiveRole =
        currentRole === "editor" || state.role === "editor" ? "editor" : "viewer";
      if (effectiveRole !== currentRole) {
        await db
          .from("document_members")
          .update({ role: effectiveRole })
          .eq("document_id", documentId)
          .eq("user_id", existingUser.id);
      }
      return c.json({ documentId, role: effectiveRole, existingSession: true });
    } catch {
      // Invalid/expired bearer token — fall through and issue a clean guest session
    }
  }

  // Create internal confirmed Supabase Auth guest user for frictionless no-login access
  const guestName = `${randomChoice(GUEST_ADJECTIVES)} ${randomChoice(GUEST_NOUNS)}`;
  const guestColor = randomChoice(GUEST_COLORS);
  const guestSecret = generateShareToken() + generateShareToken();
  const guestEmail = `guest_${crypto.randomUUID().replaceAll("-", "")}@guests.writerflow.invalid`;

  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const created = await admin.auth.admin.createUser({
    email: guestEmail,
    password: guestSecret,
    email_confirm: true,
    user_metadata: {
      is_guest: true,
      display_name: guestName,
      color: guestColor
    }
  });
  if (created.error || !created.data.user) {
    throw new HTTPException(503, { message: "Could not initialize guest access." });
  }
  const guestUser = created.data.user;
  const insertedMember = await db.from("document_members").insert({
    document_id: documentId,
    user_id: guestUser.id,
    role: state.role
  });
  if (insertedMember.error) {
    await admin.auth.admin.deleteUser(guestUser.id).catch(() => undefined);
    throw new HTTPException(503, { message: "Could not grant guest document access." });
  }
  await recordShareGuest(env, documentId, guestUser.id, tokenHash);

  const publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const signedIn = await publicClient.auth.signInWithPassword({
    email: guestEmail,
    password: guestSecret
  });
  if (signedIn.error || !signedIn.data.session) {
    await db
      .from("document_members")
      .delete()
      .eq("document_id", documentId)
      .eq("user_id", guestUser.id);
    await admin.auth.admin.deleteUser(guestUser.id).catch(() => undefined);
    throw new HTTPException(503, { message: "Could not create guest session." });
  }

  return c.json(
    {
      documentId,
      role: state.role,
      existingSession: false,
      guestName,
      guestColor,
      access_token: signedIn.data.session.access_token,
      refresh_token: signedIn.data.session.refresh_token
    },
    { headers: { "Cache-Control": "no-store" } }
  );
});

export { publicShareRoutes as shareRoutes };
