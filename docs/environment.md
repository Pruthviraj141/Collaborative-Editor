# Environment

Browser-only `.env`: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Obtain from development project's API settings; these identify project/public client, not authorization bypass. Worker `.dev.vars`: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, optional SUPABASE_SECRET_KEY for narrow administrative work, GROQ_API_KEY, GROQ_MODEL, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, APP_ORIGIN. Prefer request-scoped user JWT Supabase access; never use secret-key access without explicit authorization.

Use actual templates/config as source of executable names. Same-origin `/api/*` and `/collab/:id` avoid duplicate URL knobs. Browser keys are intentionally public; all secret/provider keys stay Worker-only. Basic diagnostics/editor preparation must start without optional Groq/LiveKit credentials, reporting unavailable rather than crashing. Validate credentials per feature request, not at unconditional module import.

Copy templates locally, fill development values, keep actual files ignored. Phase 2 stores secrets through Cloudflare secret tooling, not committed config. Do not print values in diagnostics/logs. Change VITE values requires rebuilding. Supabase local Docker is optional; external development project is acceptable. No production migration in Phase 0.

## Phase 0.5 local configuration

`.env.local` now contains only the two browser-safe VITE Supabase values. `.dev.vars` contains Worker/provider values, preserving existing nonempty settings. Both files are Git-ignored and have mode0600. No database password is required for the app or verification; unused fallback API keys are not part of the configuration. Supabase JS is already pinned. Next.js cookies/middleware and `@supabase/ssr` are unnecessary for this Vite browser client: its existing helper enables session persistence and automatic refresh. Product bearer-token verification is Phase1 work.

`pnpm verify:env` performs safe status checks: configuration presence, public Supabase Auth/JWKS/schema requests, optional privileged bucket listing, LiveKit token verification/read-only API connectivity, one small Groq JSON request validated by Zod, and local Worker health. It prints status, HTTP codes and missing variable names only. Each run makes one Groq request; run deliberately. No key rotation/fallback requests occur automatically. `pnpm verify:voice` creates a uniquely named temporary room, joins two headless Chrome participants with fake microphones, checks inbound audio RTP in both directions, disconnects and deletes the test room. This is an opt-in real development-service test, not part of normal install/build. Human microphone audibility/device quality still requires a manual test.

`pnpm build` scans browser output against configured private credentials and removes the Cloudflare plugin's copied `.dev.vars` from Worker build output. Browser-safe publishable values may be embedded intentionally. Never upload local private configuration as an artifact.

Hosted development schema/Storage setup: follow [Supabase development](supabase-development.md) and run `supabase/setup-development.sql` in the confirmed development project's SQL Editor. Add `writerflow` to exposed Data API schemas; do not expose `writerflow_private`. Auth email provider/JWKS connectivity is verified, but login/recovery/callback behavior and hosted cross-user RLS/Storage HTTP checks require the schema and development test users. Do not use secret-key access to claim user RLS passed.

Development values come from Supabase Project Settings/API, LiveKit project Settings/Keys and Groq API Keys. LiveKit credentials stay Worker-only; GROQ_MODEL is `openai/gpt-oss-20b`. All API and document WebSocket paths remain same-origin. See [Phase 0.5 report](phase-0.5-report.md) for exact readiness.
