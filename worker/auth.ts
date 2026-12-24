import { Hono } from "hono";
import { createClient } from "@supabase/supabase-js";
import type { Bindings } from "./index";

const route = new Hono<{ Bindings: Bindings }>();
const normalize = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : "");
const internalEmail = (username: string) => `${username}@users.writerflow.invalid`;
const valid = (username: string) => /^[a-z][a-z0-9_]{2,29}$/.test(username);

route.post("/:action", async (c) => {
  const action = c.req.param("action");
  if (action !== "create" && action !== "login") return c.notFound();
  const env = c.env;
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY)
    return c.json({ error: "Authentication is unavailable." }, 503);
  const payload = (await c.req.json().catch(() => null)) as {
    username?: unknown;
    password?: unknown;
  } | null;
  const username = normalize(payload?.username);
  const password = payload?.password;
  const legacy = action === "login" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username);
  if (
    (!valid(username) && !legacy) ||
    typeof password !== "string" ||
    password.length < (action === "create" ? 8 : 1) ||
    password.length > 128
  )
    return c.json(
      {
        error:
          action === "create"
            ? "Use a username of 3–30 letters, numbers or underscores and a password of at least 8 characters."
            : "Enter a valid username and password."
      },
      400
    );
  const requestIp = c.req.header("CF-Connecting-IP") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(requestIp));
  const limiterId = Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  const allowed = await env.DOCUMENTS.getByName(`auth-limit:${limiterId}`).fetch(
    "https://room.internal/auth-limit",
    { method: "POST" }
  );
  if (allowed.status === 429)
    return c.json({ error: "Too many attempts. Try again in a few minutes." }, 429);
  if (!allowed.ok) return c.json({ error: "Authentication is temporarily unavailable." }, 503);
  const publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const email = legacy ? username : internalEmail(username);
  if (action === "create") {
    const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username }
    });
    if (created.error) {
      const duplicate = /already|registered|exists|unique/i.test(created.error.message);
      return c.json(
        {
          error: duplicate
            ? "That username is taken."
            : "Account creation failed. Please try again."
        },
        duplicate ? 409 : 503
      );
    }
  }
  const result = await publicClient.auth.signInWithPassword({ email, password });
  if (result.error || !result.data.session)
    return c.json({ error: "Invalid username or password." }, 401);
  const { access_token, refresh_token } = result.data.session;
  return c.json({ access_token, refresh_token }, { headers: { "Cache-Control": "no-store" } });
});
export { route as authRoutes };
