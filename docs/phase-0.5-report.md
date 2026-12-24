# Phase 0.5 — Environment setup and integration readiness

Executed 2026-12-23 on `rebuild/writerflow-v2`. Scope: integration preparation only. No Phase1 product implementation, push, deployment, production migration or remote database write occurred. Existing user changes and legacy migration history preserved.

## Status

| Integration | Classification | Executed evidence / boundary |
|---|---|---|
| Local environment | PASS | Browser/Worker files prepared with existing nonempty values preserved; ignored, mode0600; all required fields present |
| Supabase connectivity | PASS | Public Auth settings HTTP200, email provider enabled, JWKS HTTP200 |
| Hosted Supabase schema/roles | CONFIGURED BUT UNTESTED | Data API query for writerflow schema HTTP406; requires SQL Editor setup/exposed schema and dedicated user JWTs |
| Hosted Supabase Storage | CONFIGURED BUT UNTESTED | Authenticated bucket listing HTTP200; expected private development bucket absent |
| Isolated schema/RLS/Storage | PASS | Generated setup applied twice in PGlite0.6.4; owner/editor/viewer/outsider, revocation, registered uploads, unauthorized mutation rejection and private object isolation tested |
| LiveKit token and API | PASS | Real configured credential signed token; signature/expiry/exact-room/microphone-only grants checked; authenticated read-only room API succeeded |
| LiveKit synthetic audio transport | PASS | Two headless Chrome participants joined unique temporary room, published synthetic microphone tracks and received audio RTP bytes both ways; disconnected and room deletion completed |
| LiveKit human audibility | CONFIGURED BUT UNTESTED | Real microphones, output routing, mobile/restrictive-network audio quality require manual testing |
| Groq | PASS | Exactly one configured-model request returned small diagram JSON; Zod node/edge/reference validation passed; no fallback keys used |
| Cloudflare local | PASS | Actual workerd health, SQLite DO, two-client Hocuspocus tests, binary convergence, awareness, read-only enforcement and reconnect passed |
| Cloudflare documentation MCP | FAIL | Initialize HTTP403 without OAuth challenge; application docs available directly, no runtime blocker |
| Supabase documentation MCP | CONFIGURED BUT UNTESTED | Initialize HTTP401 with OAuth discovery; no MCP authentication session; application API credentials are not MCP OAuth credentials |
| Codex project attachment | CONFIGURED BUT UNTESTED | Project MCP config present; CLI list empty, no explicit project trust entry; trust/reopen and authenticate before treating servers as connected |

## Files and commands

Private `.env.local` and `.dev.vars` are not committed. Examples contain no credentials. Existing Supabase browser helper persists/refreshes sessions with supabase-js; Next.js SSR snippets were not installed because this repository is Vite/Hono. No database password or unused fallback API keys are needed.

Added `pnpm verify:env`, `pnpm verify:voice`, `scripts/environment.mjs`, safe verification scripts, and postbuild credential scan. Verification errors redact response/provider/token details. The Cloudflare plugin copies local bindings into its Worker build directory; the postbuild step removes that file. No private credential matched the browser artifact scan.

Added generated transactional/idempotent `supabase/setup-development.sql`, additive Storage draft, checksum-based generator and isolated setup test. Original drafts/migrations remain unchanged. See [SQL Editor instructions](supabase-development.md).

Executed `pnpm check`: strict typecheck, lint, 3 unit tests, 1 official Workers runtime test and production build PASS. Executed `pnpm test:integration` PASS and `pnpm test:e2e` 2 PASS. Reran lint/build after verification script changes. Known optional bufferutil tooling warning remains; no test failure was hidden. No production credentials are required for local Cloudflare compatibility testing.

Production shell measurements remain approximately69.42kB gzip JS and2.96kB gzip CSS. These are foundation measurements, not complete product performance. Environment changes load into local Worker; health reports Supabase/voice configured without returning values.

## Manual steps and Phase1 gate

1. Confirm the hosted Supabase project is development-only; run the complete setup SQL in SQL Editor, then expose only writerflow through Data API. Detailed Auth URL/Storage configuration and rollback boundaries are in supabase-development.md.
2. Create dedicated development Auth accounts and run hosted owner/editor/viewer/outsider API/Storage checks. Do not infer hosted RLS behavior from a secret-key response or local SQL alone.
3. Trust/reopen the project in Codex, then authenticate Supabase documentation MCP through its OAuth flow. Cloudflare documentation access can remain direct HTTP/web while its MCP is unavailable; do not broaden account permissions solely to fix docs access.
4. Perform a two-human voice listening/device test before product acceptance. Automated RTP transfer is already verified.
5. Rotate private credentials disclosed in the conversation before production use and update ignored local files/provider secret stores.

No required environment variable names are missing. Hosted migration access via management OAuth/SQL Editor has not been established; supplied data-plane keys are not SQL execution credentials. The reviewed setup script is ready for that manual step. Actual local browser URL: **http://localhost:5173/**. Core runtime and provider connectivity are ready for Phase1; hosted schema installation and full user authorization verification remain pending. Phase1 was not started.

## Hosted verification follow-up

Both private buckets now exist (HTTP200 bucket inspection). `pnpm verify:supabase` was executed but stopped before creating any fixture because the hosted Data API still returns HTTP406/PGRST106 for the writerflow profile. Hosted tables, indexes, RLS rules and user CRUD/Storage behavior therefore remain **CONFIGURED BUT UNTESTED**. Bucket privacy alone is verified; policy enforcement is not inferred from it.

Run `supabase/verify-development.sql` in the development SQL Editor for read-only catalog evidence. Add `writerflow` to exposed Data API schemas, confirm setup completed, and run `pnpm verify:supabase` for ephemeral user-JWT tests. A publishable/secret data-plane key is not management OAuth or direct SQL access. No existing user records were queried or modified during the blocked preflight.
