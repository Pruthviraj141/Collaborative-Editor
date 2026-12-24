import { createClient } from "@supabase/supabase-js";
import { HTTPException } from "hono/http-exception";
import type { Bindings } from "./index";

const authOptions = { persistSession: false, autoRefreshToken: false };

export function database(env: Bindings, token?: string) {
  const key = token ? env.SUPABASE_PUBLISHABLE_KEY : env.SUPABASE_SECRET_KEY;
  if (!env.SUPABASE_URL || !key)
    throw new HTTPException(503, { message: "Database is not configured." });
  return createClient(env.SUPABASE_URL, key, {
    auth: authOptions,
    ...(token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {})
  });
}

export async function identity(env: Bindings, token: string) {
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY)
    throw new HTTPException(401, { message: "Sign in to continue." });
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: authOptions
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HTTPException(401, { message: "Sign in again to continue." });
  return data.user;
}

export const metadata =
  "id,owner_id,title,archived_at,updated_at,content_epoch,permissions_version";

export async function digest(value: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
    (x) => x.toString(16).padStart(2, "0")
  ).join("");
}

export function isGuestUser(user: { user_metadata?: Record<string, unknown> }) {
  return Boolean(user.user_metadata?.is_guest);
}

export async function access(env: Bindings, token: string, id: string) {
  if (!token) throw new HTTPException(401, { message: "Sign in to continue." });
  const db = database(env, token).schema("writerflow");
  const [user, document] = await Promise.all([
    identity(env, token),
    db.from("documents").select(metadata).eq("id", id).maybeSingle()
  ]);
  if (document.error)
    throw new HTTPException(503, { message: "Document database is unavailable." });
  if (!document.data) throw new HTTPException(404, { message: "Document unavailable." });
  if (document.data.owner_id === user.id)
    return { user, document: document.data, role: "owner" as const };
  const member = await db
    .from("document_members")
    .select("role")
    .eq("document_id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (member.error) throw new HTTPException(503, { message: "Could not verify document access." });
  const role = member.data?.role;
  if (role !== "editor" && role !== "viewer")
    throw new HTTPException(404, { message: "Document unavailable." });
  return { user, document: document.data, role };
}
