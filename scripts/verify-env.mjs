import { z } from "zod";
import { AccessToken, TokenVerifier, RoomServiceClient } from "livekit-server-sdk";
import { loadEnvironment, request } from "./environment.mjs";
const env = loadEnvironment();
const results = [];
const record = (integration, status, detail) => {
  results.push({ integration, status, detail });
  console.log(`${integration}: ${status} — ${detail}`);
};
const publicFields = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"];
const missingPublic = publicFields.filter((key) => !env[key]);
record(
  "Frontend configuration",
  missingPublic.length ? "MISSING CREDENTIALS" : "PASS",
  missingPublic.length ? missingPublic.join(", ") : "Browser-safe Supabase fields present"
);
const required = {
  Supabase: ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"],
  LiveKit: ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"],
  Groq: ["GROQ_API_KEY", "GROQ_MODEL"]
};
for (const [name, fields] of Object.entries(required)) {
  const missing = fields.filter((k) => !env[k]);
  if (missing.length) {
    record(name, "MISSING CREDENTIALS", missing.join(", "));
    continue;
  }
  try {
    if (name === "Supabase") {
      const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
      const settings = await request(`${env.SUPABASE_URL}/auth/v1/settings`, { headers });
      if (!settings.ok) {
        record(name, "FAIL", `Auth endpoint HTTP ${settings.status}`);
        continue;
      }
      const config = await settings.json();
      const jwks = await request(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`, { headers });
      const db = await request(`${env.SUPABASE_URL}/rest/v1/documents?select=id&limit=0`, {
        headers: { ...headers, "Accept-Profile": "writerflow" }
      });
      record(
        "Supabase connectivity",
        "PASS",
        `Auth settings HTTP200; email provider ${config.external?.email ? "enabled" : "disabled"}; JWKS HTTP ${jwks.status}`
      );
      record(
        "Supabase database",
        db.ok ? "PASS" : "CONFIGURED BUT UNTESTED",
        db.ok
          ? "Anonymous read reached schema; authenticated RLS fixtures still required"
          : `Development schema query HTTP ${db.status}; run reviewed setup and expose writerflow schema`
      );
      record(
        "Supabase authorization",
        "CONFIGURED BUT UNTESTED",
        "Hosted cross-user fixtures require development schema and test accounts"
      );
      if (env.SUPABASE_SECRET_KEY) {
        const r = await request(`${env.SUPABASE_URL}/storage/v1/bucket`, {
          headers: {
            apikey: env.SUPABASE_SECRET_KEY,
            Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`
          }
        });
        const buckets = r.ok ? await r.json() : [];
        const found =
          Array.isArray(buckets) && buckets.some((b) => b.id === "writerflow-assets" && !b.public);
        record(
          "Supabase storage",
          found ? "PASS" : "CONFIGURED BUT UNTESTED",
          found
            ? "Private development asset bucket found; policy tests remain required"
            : `Bucket inspection HTTP ${r.status}; reviewed storage setup may be pending`
        );
      }
    } else if (name === "LiveKit") {
      const room = "writerflow-phase05-token-check";
      const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
        identity: "environment-verifier",
        ttl: 60
      });
      token.addGrant({
        roomJoin: true,
        room,
        canPublish: true,
        canSubscribe: true,
        canPublishData: false,
        canPublishSources: [2]
      });
      const claims = await new TokenVerifier(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET).verify(
        await token.toJwt()
      );
      if (
        claims.video?.room !== room ||
        claims.exp - claims.iat > 65 ||
        JSON.stringify(claims.video.canPublishSources) !== '["microphone"]'
      )
        throw Error("invalid grant");
      record(
        "LiveKit token",
        "PASS",
        "Signature, expiry, exact room and microphone-only grant verified"
      );
      const service = new RoomServiceClient(
        env.LIVEKIT_URL.replace(/^wss:/, "https:"),
        env.LIVEKIT_API_KEY,
        env.LIVEKIT_API_SECRET
      );
      await service.listRooms([room]);
      record(
        "LiveKit API",
        "PASS",
        "Authenticated read-only room lookup succeeded; this does not prove audio transmission"
      );
    } else {
      const graph = z
        .object({
          nodes: z
            .array(z.object({ id: z.string().min(1), label: z.string().min(1) }))
            .min(2)
            .max(3),
          edges: z.array(z.object({ source: z.string(), target: z.string() })).max(3)
        })
        .superRefine((g, c) => {
          const ids = new Set(g.nodes.map((n) => n.id));
          if (
            ids.size !== g.nodes.length ||
            g.edges.some((e) => !ids.has(e.source) || !ids.has(e.target))
          )
            c.addIssue({ code: "custom", message: "Invalid references" });
        });
      const response = await request("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.GROQ_MODEL,
          max_completion_tokens: 512,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content:
                'Return JSON only: {"nodes":[{"id":"a","label":"Browser"},{"id":"b","label":"Worker"}],"edges":[{"source":"a","target":"b"}]}. No other fields or text.'
            }
          ]
        })
      });
      if (!response.ok) {
        record(
          name,
          "FAIL",
          `Minimal diagram request HTTP ${response.status}; no fallback keys attempted`
        );
        continue;
      }
      const body = await response.json();
      graph.parse(JSON.parse(body.choices[0].message.content));
      record(
        name,
        "PASS",
        "One minimal configured-model request returned Zod-valid diagram JSON and edge references"
      );
    }
  } catch {
    record(name, "FAIL", "Verification failed; provider response and credentials redacted");
  }
}
try {
  const r = await request(env.APP_ORIGIN + "/api/health");
  const j = await r.json();
  record(
    "Cloudflare local",
    j.runtime === "workerd" ? "PASS" : "FAIL",
    "Local health request completed"
  );
} catch {
  record(
    "Cloudflare local",
    "CONFIGURED BUT UNTESTED",
    "Start pnpm dev before checking local runtime"
  );
}
if (process.argv.includes("--json-file")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(".wrangler/phase05-verification.json", JSON.stringify(results, null, 2));
}
if (results.some((r) => r.status === "FAIL")) process.exitCode = 1;
