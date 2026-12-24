# Research log

Research date: 2026-12-23. Primary sources below were opened directly; runtime results are tracked separately in [Phase 0 report](phase-0-report.md). Web docs evolve, so package peer metadata and actual local builds determine the compatible set, not the docs banner alone.

| Official source | Finding / decision |
|---|---|
| https://react.dev/ | React 19 docs; use stable installed React with matching DOM/types and test editor peers. |
| https://vite.dev/guide/ | Build tool with lazy chunks; selected version is constrained by official Cloudflare plugin peers and Node. |
| https://www.typescriptlang.org/docs/handbook/2/basic-types.html | Strict mode required across browser, shared and runtime boundaries. Selected TS5.9.3 because installed lint tooling excludes TS7; see dependency-decisions.md. |
| https://tailwindcss.com/docs/installation/using-vite | Tailwind v4 official Vite integration; use semantic theme variables. |
| https://ui.shadcn.com/docs/installation/vite | Selective source components; avoid full UI package installation. |
| https://hono.dev/docs/getting-started/cloudflare-workers | Fetch-based Worker routing; typed bindings, no HTTP listen server. |
| https://developers.cloudflare.com/workers/vite-plugin/ | Official plugin runs Worker code in local workerd; docs now describe v2. |
| https://developers.cloudflare.com/workers/testing/vitest-integration/ | Official runtime testing required; Node tests do not establish runtime compatibility. |
| https://developers.cloudflare.com/durable-objects/platform/limits/ | SQLite object storage and bounded messages; see deployment budget. |
| https://supabase.com/docs/guides/auth | Auth identity plus RLS data authorization; public key never grants bypass. |
| https://tiptap.dev/docs/editor/extensions/functionality/collaboration | Tiptap 3 collaborative editing; disable duplicate history and align extension versions. |
| https://tiptap.dev/docs/hocuspocus/server/methods | This URL could not be retrieved by web reader; foundation uses installed source/API inspection and runtime prototype as decisive evidence. |
| https://docs.yjs.dev/ | Shared types, awareness and differential updates; one compatible Yjs runtime. |
| https://reactflow.dev/learn/advanced-use/performance | Stable/memoized node renderers and callbacks; avoid broad all-node subscriptions. Pin React Flow12 for tested reference APIs; v13 requires adapter migration. |
| https://docs.livekit.io/reference/server-sdk-js/ | Server SDK 2.21.0 docs; web crypto/token build must be verified in Worker. |
| https://docs.livekit.io/frontends/reference/tokens-grants/ | Room-scoped grants; token expiration controls initial join, not automatic active-session revocation. |
| https://console.groq.com/docs/structured-outputs | Strict json_schema support is model-specific; JSON object mode does not guarantee schema compliance. Validate regardless. |
| https://console.groq.com/docs/rate-limits | Organization/model RPM/RPD/TPM limits; inspect current account values and Retry-After. |
| https://playwright.dev/docs/intro | Browser install required; separate browser tests from actual media connectivity. |
| https://vitest.dev/guide/ | Use official Cloudflare test plugin version with compatible Vitest peer set. |

Alternatives rejected: Next/Express add another server framework; Excalidraw stores whole scenes rather than the desired per-entity diagram contract; full Archboard imports unrelated state/persistence/agent systems; socket echo alone is not provider evidence; browser full-snapshot backup repeats the legacy race. Hocuspocus integration remains conditional on actual runtime evidence. Do not infer current pricing from package docs; use [deployment plan](phase-2-plan.md).
