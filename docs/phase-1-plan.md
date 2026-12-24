# Phase 1 implementation blueprint

Phase 1 delivers the complete local application, with no production provisioning. Read AGENTS.md, progress.md and [architecture](architecture.md); verify Phase 0 report blockers before changing core runtime. Work in the following order. Each row states expected behavior/data, owning files, UX/failures and an acceptance test; feature documents linked by name supply detailed contracts. Every capability remains inside Phase 1, not an extra major phase.

## 1. Final design system and shell

Expected behavior/API/data: local theme preference. Relevant files: `src/app, src/styles, src/components/ui` (create feature files as needed, avoid empty abstractions). UI: Responsive header/sidebar, accessible primitives, original identity. Failure states: No credentials needed; theme errors fall back to system. Acceptance/testing: 390/768/1440px keyboard and contrast checks.

## 2. Authentication

Expected behavior/API/data: Supabase Auth JWT. Relevant files: `src/features/auth, worker/middleware` (create feature files as needed, avoid empty abstractions). UI: Login/signup/logout/recovery and expired session states. Failure states: Invalid token 401; never trust client user ID. Acceptance/testing: Two accounts, refresh, expiry and sign-out with pending draft.

## 3. Dashboard and document CRUD

Expected behavior/API/data: documents + owner policy. Relevant files: `src/features/dashboard, worker/routes/documents` (create feature files as needed, avoid empty abstractions). UI: Recent/shared lists, search, create, rename, archive/delete confirmation. Failure states: 403/404, network retry, pagination. Acceptance/testing: Owner CRUD and outsider isolation SQL/API tests.

## 4. Permissions and sharing

Expected behavior/API/data: members/invites + content role epoch. Relevant files: `src/features/sharing, worker/services/authorization` (create feature files as needed, avoid empty abstractions). UI: Role selector, invite/revoke and clear access explanation. Failure states: Expired/reused invite, viewer writes, revoked open room. Acceptance/testing: Owner/editor/viewer/outsider matrix incl active socket revocation.

## 5. Collaborative Tiptap

Expected behavior/API/data: Tiptap fragment + metadata; collaboration endpoint. Relevant files: `src/features/editor, shared schemas` (create feature files as needed, avoid empty abstractions). UI: All formatting in editor.md, cursors, slash commands, diagram block. Failure states: Read-only/offline/load errors. Acceptance/testing: Two real providers plus browser concurrent rich-text edits.

## 6. Reliable persistence and reconnect

Expected behavior/API/data: incremental SQLite updates + checkpoints. Relevant files: `worker/durable-objects, src/features/collaboration` (create feature files as needed, avoid empty abstractions). UI: Honest save/connection states and retry. Failure states: Crash, storage failure and replay corruption fail closed. Acceptance/testing: Kill/restart process, duplicate update, compaction fault and ack coverage.

## 7. Advanced diagram editor

Expected behavior/API/data: versioned graph + asset references. Relevant files: `src/features/diagrams` (create feature files as needed, avoid empty abstractions). UI: Every shape/tool/style/route/template in parity matrix. Failure states: Unsupported import, invalid geometry, unavailable assets. Acceptance/testing: Browser creation/move/resize/edge-follow, export and keyboard tests.

## 8. Diagram synchronization

Expected behavior/API/data: deterministic per-diagram node/edge maps with nested entity fields (diagram-data-model.md). Relevant files: `src/features/diagrams binding, shared graph` (create feature files as needed, avoid empty abstractions). UI: Remote selection/drag preview with stable local frame rate. Failure states: Concurrent move/style/delete without whole graph overwrite. Acceptance/testing: Two clients edit separate fields; final position durable after reconnect.

## 9. AI diagrams

Expected behavior/API/data: Groq validated graph + one Yjs transaction. Relevant files: `worker/routes/ai, src/features/ai` (create feature files as needed, avoid empty abstractions). UI: Prompt, preview, apply, cancel, explicit failure. Failure states: 429/deadline/invalid schema/reference; no fake fallback success. Acceptance/testing: Stub upstream cases plus authorized dev-provider smoke.

## 10. Live voice rooms

Expected behavior/API/data: LiveKit room token / membership. Relevant files: `worker/services/voice, src/features/voice` (create feature files as needed, avoid empty abstractions). UI: Join/mute/leave/device/speaking/participants. Failure states: Mic denial, revoked role, SDK failure and reconnect. Acceptance/testing: Dummy Worker grant test plus real two-user audio smoke.

## 11. Version history

Expected behavior/API/data: immutable version backups + content epoch. Relevant files: `worker/routes/versions, src/features/sharing` (create feature files as needed, avoid empty abstractions). UI: List/preview/owner restore confirmation. Failure states: Missing backup, restore failure, stale client updates. Acceptance/testing: Pre-restore backup, atomic epoch change, old offline update rejection.

## 12. Offline recovery

Expected behavior/API/data: y-indexeddb scoped user/doc/epoch. Relevant files: `src/features/collaboration` (create feature files as needed, avoid empty abstractions). UI: Queued indicator, recovery/export conflict dialog. Failure states: Quota exhaustion, revoked access and restore epoch mismatch. Acceptance/testing: Offline edit/reload/reconnect convergence and permission checks.

## 13. PDF and diagram export

Expected behavior/API/data: print stylesheet + SVG/PNG/JSON adapters. Relevant files: `src/features/export` (create feature files as needed, avoid empty abstractions). UI: Print preview, file name and export progress. Failure states: Missing assets, oversized graph, denied clipboard. Acceptance/testing: Long document and complex graph fidelity; no clipped large scene.

## 14. Mobile responsiveness

Expected behavior/API/data: local viewport state only. Relevant files: `feature layouts` (create feature files as needed, avoid empty abstractions). UI: Fullscreen diagrams, bottom sheets, safe-area voice. Failure states: Virtual keyboard occlusion and orientation. Acceptance/testing: Touch browser tests and real mobile voice.

## 15. Accessibility

Expected behavior/API/data: semantic DOM and focus conventions. Relevant files: `all UI modules` (create feature files as needed, avoid empty abstractions). UI: Labels, focus restore, reduced motion and live error announcements. Failure states: No focus traps or canvas-only inaccessible actions. Acceptance/testing: Keyboard + automated checks + manual screen reader smoke.

## 16. Performance improvement

Expected behavior/API/data: fixtures in performance.md. Relevant files: `src feature chunks, DO compaction` (create feature files as needed, avoid empty abstractions). UI: Responsive typing and scoped updates. Failure states: Bundle/CPU/memory budget regressions. Acceptance/testing: Production chunk/gzip report and representative p95/FPS trace.

## 17. Complete local integration

Expected behavior/API/data: isolated Supabase + dummy providers + dev services. Relevant files: `tests/integration, tests/e2e` (create feature files as needed, avoid empty abstractions). UI: One URL runnable application. Failure states: Report blocked external service tests separately. Acceptance/testing: pnpm check + actual runtime/provider/browser tests + local user walkthrough.

## Completion gate

A user can `pnpm install --frozen-lockfile` then `pnpm dev`, open the printed same-origin browser URL and test the complete product using isolated development credentials. Publish exact local setup, migration command and seeded user procedure. Owner/editor/viewer enforcement, durable save acknowledgment and restart recovery are required; cosmetic success cannot substitute. Document live-service credentials and tests actually run. Phase 2 alone handles real Cloudflare deployment, production Supabase, domains, TLS, usage budgets and live production voice.
