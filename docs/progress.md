# Progress

## Phase 1.6 — Collaboration and voice reliability

Hocuspocus merges browser updates over a fixed 40 ms window. The room persists each received batch immediately, while the editor waits for a storage sync reply before showing Saved. Compaction runs after editing pauses or the room empties, replacing the log atomically once it reaches 256 rows or 1 MiB of incremental data with at least 32 rows. Permissions retain the 15-second check and immediate invalidation. Concurrent checks for one token share in-flight work, and opening a document no longer repeats the metadata request.

The voice room stays mounted across writing and canvas navigation. LiveKit handles microphone processing, reconnects and device switching. Voice includes a user gesture to recover blocked playback and disposes room resources on leave.

The configured development database is missing the checkpoint `label` column and invitation RPC from [the reviewed application migration](../supabase/drafts/202612230003_application.sql). Both buckets are private. The app's compatibility path supports checkpoint creation and restore on the current schema. Apply that additive migration only in the confirmed target project after reviewing its schema and migration state.

Local workerd and two independent Chromium sessions verified a 12-edit burst sent as one update, offline reconnect and save, refresh, checkpoint restore with a pre-restore backup, private asset access, and live link revocation. Shape dragging sent no updates in motion and one on release. Synthetic audio flowed both ways, and the same call survived switching views. Typecheck, production build, browser secret scan and Wrangler dry run passed. Hosted latency, billed room duration and human microphone quality remain unmeasured.

## Focused canvas performance fix

A 50-node/100-edge browser comparison identified whole-graph serialization on single-record edits: 150 Y.Map serializations before, 1 after. Graph observers now publish changed records once per Yjs transaction and preserve unchanged render identities. Memoized the hidden export SVG and inspector, stabilized toolbar callbacks, coalesced drag positions with requestAnimationFrame, removed duplicate release writes, and removed canvas blur/shadow/transition costs. Local awareness no longer rebuilds remote cursor UI; idle/panning pointer events avoid layout reads.

Focused comparison, quick Chromium interaction check and typecheck passed. Dragging produced zero document writes and release exactly one final transaction; peer synchronization, remote labels, resizing and local pan/zoom remained working. No sustained FPS claim or backend/dependency changes.

## Diagram navigation and permanent 15px defaults

Improved the native React Flow viewport: faster two-axis scroll, normalized Linux wheel/pinch input, cursor-anchored Ctrl/Meta zoom, immediate zoom buttons, temporary Space-pan with blur recovery, partial marquee selection, and no shared writes/cursor broadcasts while panning. Toolbar hints now have valid small typography and remain visible on mobile. One frontend constant controls 15px label defaults while explicitly customized font sizes remain intact.

Chromium and Firefox input/manipulation checks passed; inspected desktop and mobile screenshots. Typecheck, lint, unit tests and production build passed. Browser events exercised trackpad-style gestures; physical trackpad hardware and sustained FPS were not measured. Details and research links are in [diagram engine](diagram-engine.md#implemented-viewport-controls).

## Blue-gray theme and expressive diagrams

Centralized application colors now use layered charcoal/blue-gray surfaces, warm white text and muted blue actions, with a consistent light theme. Diagram paint is no longer desaturated by dark mode. Added text and connector color pickers, retained the quick palettes and original logo colors, and raised default shape labels to 25px (connector labels 18px). New templates and AI output receive frontend semantic colors and roomier geometry; saved user colors and positions are preserved.

Focused browser review covered dark/light diagram rendering, the inspector, template gallery, landing page and mobile. Confirmed palette clicks update the Yjs record, theme changes leave graph data unchanged, and an encoded Yjs document restores the same colors. Typecheck, lint and production build passed. Existing end-to-end verification passed earlier in this refinement; the final diagram styling received the focused checks above. No backend or dependency changes.

## Final frontend refinement

The signed-out experience has a responsive, CSS-animated writing and diagram preview. Recent is the only dashboard view and includes active documents shared with the account. The editor uses its existing metadata endpoint for header renames. New public links default to Can edit, while existing links retain their stored permission. Guests can reuse a browser-local name for collaboration presence. Opening and reconnecting use the current application and provider states. The template gallery loads its original previews as they approach the visible grid.

Verified in Chrome at 1440px, 768px, and 390px, with isolated owner and guest contexts. The browser journey covered real sign-in, document creation, title persistence and dashboard search, editable and viewer links, named cursors, live text and diagram changes, WebSocket recovery, template insertion, LiveKit across editor views, and link revocation. Unit, workerd, integration, and Playwright tests passed. Separate development checks verified two-way synthetic LiveKit audio and authenticated Groq diagram generation. Human microphone quality and input latency were not benchmarked. See [production bundle measurements](performance.md#final-frontend-refinement).

## Phase 1.5 — Lightweight product refinement

Refined WriterFlow without rebuilding or adding backend services/dependencies (and removed unused `clsx` and `tailwind-merge`). See [PHASE-1.5-REPORT.md](../PHASE-1.5-REPORT.md) for bundle deltas, verification results, and Phase 2 readiness.

- **Wider writing workspace & inline diagram titles (`src/features/editor/DocumentEditor.tsx`, `shared/diagrams.ts`, `src/features/diagrams/model.ts`, `src/styles/index.css`)**: Widened `.paper` to `min(calc(100% - 32px), 1080px)`, removed word counts completely while preserving diagram `shape · link` counts, and added inline editable diagram titles backed by Yjs `diagram:<id>:meta` (`Enter` saves, `Escape` cancels and resets `cancelledRef`, viewer read-only, collaborative sync & reload persistence).
- **Deterministic layered layout & upgraded AI generation (`shared/layout.ts`, `shared/graph.ts`, `worker/ai.ts`)**: Added a 0-dependency Sugiyama-style layout engine supporting DAG longest-path layering, barycenter crossing minimization, `LR`/`TB` directions, DFS cycle/feedback back-edge perimeter routing, automatic `group` boundary frames, and smart handle selection. Upgraded Groq generation to output structured graphs (up to 24 nodes / 48 edges) with boundaries, decisions, feedback loops, and `brandIcon` slugs.
- **Lazy 42-template gallery & 55-icon catalog (`src/features/diagrams/templates.ts`, `TemplateModal.tsx`, `iconCatalog.ts`, `BrandIcon.tsx`, `DiagramToolbar.tsx`, `DiagramEditor.tsx`, `ShapeNode.tsx`, `Preview.tsx`)**: Added searchable lazy-loaded templates across 5 categories with live SVG thumbnails and one-click undoable insertion, searchable lazy-loaded architecture logos/icons with click/drag placement and SVG/PNG export support, on-demand Auto Layout button, inline diagram topbar title, and auto-selection after duplicate/paste.
- **Voice polish (`src/features/voice/Voice.tsx`)**: Added pulsing `Reconnecting…` indicator and `devicechange` listener for graceful microphone updates.

Verified with `pnpm check` (typecheck, lint, 9/9 unit tests, workerd runtime test, build + secret scan), `pnpm test:integration`, `pnpm test:e2e` (2/2), `pnpm verify:voice`, `pnpm cf:dry-run`, `node scripts/verify-repair.mjs` (16/16 workflows), and real Chrome Phase 1.5 checks (1080px paper, no word counts, inline title Escape/Enter + reload + guest sync, 42-template modal, lazy icon picker, Auto Layout, 390px mobile, and 50-node / 100-edge stress render & drag). No push or deployment performed.

## UI/UX, diagram editor, and guest link sharing repair

Fixed broken invitation redemption, added no-login shareable links (`/s/:token`), overhauled the React Flow diagram editor and Tiptap writing experience, and made LiveKit voice persistent across writing and diagram views:

- **Sharing & guest access (`worker/share.ts`, `worker/documents.ts`, `worker/index.ts`, `src/features/editor/ShareModal.tsx`, `src/features/workspace/Workspace.tsx`)**:
  - Root causes of broken sharing fixed: `202612230003_application.sql` (`writerflow.accept_document_invite` RPC and `document_versions.label`) was not applied on the hosted Supabase DB (`PGRST202` / `42703`), `anonymous_users` is disabled in Supabase Auth, `Workspace.tsx` blocked unauthenticated visitors behind `<Auth />`, and `SharePanel` generated `localhost` links requiring pre-registered usernames.
  - Added "Anyone with the link" (`Can view` / `Can edit` / `Disable` / `Regenerate`) backed by 192-bit random SHA-256-hashed tokens in `writerflow.document_invites` and per-document share state in `DocumentRoom` (`share:<docId>`), with automatic internal guest Supabase Auth accounts (`is_guest: true`), friendly guest names/colors, refresh persistence, immediate role downgrade/revocation across API, RLS, Hocuspocus DO, and LiveKit, and non-loopback origin resolution (`resolveShareOrigin` + `vite.config.ts` `allowedHosts: true`).
  - Added HTTP/LAN-safe UUID generation (`randomId` in `shared/diagrams.ts`) so non-HTTPS LAN origins work without `crypto.randomUUID()` errors.
  - Fixed `/api/documents/accept` and `/api/documents/:id/versions` compatibility when `202612230003_application.sql` is pending on hosted Supabase.
- **Diagram editor overhaul (`src/features/diagrams/DiagramEditor.tsx`, `ShapeNode.tsx`, `SmartEdge.tsx`, `DiagramToolbar.tsx`, `DiagramInspector.tsx`, `geometry.ts`, `Preview.tsx`, `shared/graph.ts`)**:
  - Kept `@xyflow/react` as the single engine bound incrementally to Yjs `diagram:<id>:nodes` / `edges`.
  - Added click-to-place & drag-to-draw with live ghost previews, drag-and-drop from palette, double-click inline text/edge label editing, 8-point resizing, perimeter handles (`4/8/12/16`) with arrow drag-to-connect, draggable edge waypoints + midpoint bend handles, straight/curved/orthogonal routing, alignment snap guides, multi-select align/distribute, layer ordering, collapsible Layers panel, contextual appearance controls, collaborator diagram cursors, and accurate SVG/PNG/preview rendering.
- **Writing & persistent voice (`src/features/editor/DocumentEditor.tsx`, `src/features/voice/Voice.tsx`)**:
  - Caret-anchored searchable slash command menu (`/`), active formatting states, inline link popover, contextual table controls, scroll-preserving diagram modal, and persistent one-click LiveKit voice bar across writing and diagram editing.

Verified with `pnpm check`, `pnpm test:integration`, `pnpm verify:auth`, `pnpm test:e2e`, `pnpm cf:dry-run`, and full 16-workflow real-Chrome verification (`node scripts/verify-repair.mjs` over both `http://localhost:5173` and `http://192.168.1.11:5173`) with desktop (`1440×900`) and mobile (`390×844`) screenshot inspection.

## Username authentication update

The application now presents one username/password welcome screen with Sign in and Create account choices. The Worker maps normalized usernames to internal Supabase Auth identifiers, confirms newly created accounts server-side, and returns a Supabase session to the browser client. Supabase persists and refreshes that session; passwords are not stored in browser storage. Existing email accounts can still sign in by entering their email in the username field. Invitation creation now accepts usernames, while legacy email invitations remain compatible. A Durable Object enforces a basic 12-attempts-per-10-minutes limit per IP. No database migration or existing document changes were required.

`pnpm verify:auth` passed with a real temporary hosted account: creation, same-document session restoration after reload, logout, another browser-context login with uppercase username, document ownership and case-insensitive duplicate rejection. Fixture account/document were deleted. `pnpm typecheck`, `pnpm lint`, `pnpm test` (3/3) and `pnpm build` passed. The build's browser secret check passed. Username invitation redemption, password recovery for username-only accounts and physical voice quality were not exercised in this auth update. Local URL: http://localhost:5173. No deployment or push.

Current work is Phase 1. See [Phase 1 report](phase-1-report.md) for the latest application and test status. Earlier Phase 0 and 0.5 entries below preserve their historical evidence.

Phase 0 preparation is implemented in isolated worktree `/mnt/projects/writerflow/writerflow-v2`, local branch `rebuild/writerflow-v2`. Original main checkout and its uncommitted README remain intact; recovery commit `d7e15b1c9c676b2ccfba0824b86d6e2f7b61b106`. No remote push, deployment or production migration performed.

Read [Phase 0 report](phase-0-report.md) for executed checks, limitations and blockers. Read [Phase 1 plan](phase-1-plan.md) before implementing the product; read [Phase 2 plan](phase-2-plan.md) before production work.

Implemented: React/Vite shell, Hono Worker, SQLite Durable Object, real Hocuspocus connection adapter, incremental Yjs storage, focused real-provider compatibility prototypes, custom React Flow prototype, draft RLS schema, development-only diagnostics, project skills, documentation MCP configuration and feature specifications.

Planned in Phase 1: production-grade authentication/authorization, durable save acknowledgment UX, backup/restore protocol, complete Tiptap editor, complete diagram functionality, real service integration, voice UX, assets, export and offline recovery. A working prototype does not establish product completeness.

External verification pending: trusted/restarted Codex MCP attachment; Cloudflare docs endpoint access; Supabase documentation authentication; isolated full Supabase/PostgREST/Storage service; development LiveKit audio connectivity and real provider credentials. No alternative architecture was silently adopted.

Final executed verification: frozen install; strict typecheck; lint; three focused unit tests; one official workerd runtime test; actual Hocuspocus integration; two Chrome tests including two-client diagram positions and LiveKit lazy import; process restart recovery; build; binding generation; deployment dry run. All passed. See report for sizes and optional bufferutil warning. Full service/MCP blockers remain explicit; phase status PARTIAL with verified core runtime and a complete Phase1 blueprint.

## Phase 0.5 integration readiness

Local configuration prepared privately; no required variable names missing. Supabase Auth/JWKS connectivity PASS, hosted writerflow schema not exposed and expected private bucket absent. Reviewed transactional development setup plus isolated RLS/Storage tests PASS; manual SQL Editor installation and hosted user tests pending. Real LiveKit token/API and two-browser synthetic audio RTP PASS, human listening/device test pending. Groq one-request Zod-valid diagram smoke PASS. Existing workerd/Hocuspocus/unit/browser checks PASS. Added verify:env and opt-in verify:voice; production build scans browser artifacts and removes copied private Worker bindings. MCP403/401 are documented tooling limitations and do not block app APIs. Read [Phase0.5 report](phase-0.5-report.md) and [hosted setup](supabase-development.md) before next work. Phase1 has not begun.

## Hosted Supabase verification follow-up

Rechecked the configured development Data API. Both `writerflow-assets` and `writerflow-versions` buckets now exist and are private (authenticated bucket inspection HTTP200). However, even a service-role request with `Accept-Profile: writerflow` returns HTTP406/PGRST106, “Invalid schema: writerflow”. The schema is still unavailable through PostgREST; the generic /rest/v1 URL does not select or expose it.

Added `pnpm verify:supabase`: preflight, temporary owner/editor/viewer/outsider Auth users, user-JWT CRUD/isolation/role checks, Storage permission tests, revocation and cleanup. Execution stopped at schema preflight; no test users or records were created. Those hosted role tests have NOT passed or run yet. Add `writerflow` under Project Settings → Data API → Exposed schemas, preserving existing entries and never exposing `writerflow_private`, then rerun. Confirm the reviewed setup SQL completed. No hosted migration or API settings were changed automatically.

Added read-only `supabase/verify-development.sql` for SQL Editor inspection of tables, actual RLS flags/policies, indexes, constraints, buckets and migration checksums. Data-plane API keys cannot inspect PostgreSQL catalogs directly, so hosted index/catalog verification requires SQL Editor results or scoped SQL access. Do not claim local draft definitions verify hosted indexes. Phase1 remains unstarted.

`pnpm verify:env` rerun completed: frontend configuration, Supabase Auth/JWKS connectivity, private asset bucket discovery, LiveKit token/API, Groq structured diagram request and local workerd health PASS. Database schema access and hosted authorization remain CONFIGURED BUT UNTESTED because of HTTP406. Lint and git diff whitespace checks passed. No additional AI requests or hosted fixture writes were made after that run. Official references: https://supabase.com/docs/guides/api/using-custom-schemas and https://docs.postgrest.org/en/stable/references/errors.html (PGRST106 means schema is absent from exposed db-schemas configuration).

Supabase MCP: supplied endpoint is recorded in project `.codex/config.toml`, registered globally via `codex mcp add`, and OAuth authenticated. `codex mcp list` reports enabled; this already-running conversation has not yet attached the new server, so restart/reopen and run a harmless docs lookup. OAuth scopes include broad database/project access; elicitation skips do not constrain scopes. The MCP ref `ppfponykzvitdjifjasi` differs from the app API host ref `rtkqjxbaocypbxzllinh`; confirm these identify the intended same development project before using MCP database capabilities. Details: [skills and MCP](skills-and-mcp.md#supabase-mcp-setup-2026-12-24).
