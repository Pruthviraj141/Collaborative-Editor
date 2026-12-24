# WriterFlow 2.0 — Phase 1.5 Report

Date: 2026-12-24  
Branch: `rebuild/writerflow-v2` (local only — **not pushed or deployed**)  
Local URL: `http://localhost:5173` (LAN: `http://192.168.1.11:5173`)

## Improvements completed

- **Wider writing workspace & inline diagram titles** ([DocumentEditor.tsx](src/features/editor/DocumentEditor.tsx), [diagrams.ts](shared/diagrams.ts), [model.ts](src/features/diagrams/model.ts), [index.css](src/styles/index.css)):
  - Expanded `.paper` to `min(calc(100% - 32px), 1080px)` with balanced rectangular word-processor proportions and no nested scrolling.
  - **Removed word counts completely** from the editor state and footer; preserved diagram `X shapes · Y links` counts.
  - Added inline editable diagram titles inside both the embedded document card and the diagram topbar (`Enter` saves, `Escape` cancels cleanly, viewer read-only, Yjs `diagram:<id>:meta` sync, reload persistence, and backward-compatible `"Diagram"` default).
- **Deterministic layered layout & intelligent AI diagrams** ([layout.ts](shared/layout.ts), [graph.ts](shared/graph.ts), [ai.ts](worker/ai.ts)):
  - Implemented a 0-dependency Sugiyama-style layout engine (`shared/layout.ts`) running identically in Worker and browser: DFS cycle/feedback back-edge routing (dashed orthogonal perimeter arcs), longest-path DAG layering, 4-sweep barycenter crossing minimization, symmetric layer centering, automatic `group` boundary frame synthesis, and smart handle assignment.
  - Upgraded Groq diagram generation to produce structured graphs (`title`, `direction: "LR" | "TB"`, `group`, `brandIcon`, branching diamonds, feedback loops, concise edge labels; up to 24 nodes / 48 edges) validated by Zod and laid out deterministically.
  - Added on-demand **Auto layout** button in the diagram topbar (single undoable Yjs transaction; never runs during drag).
- **Lazy template gallery & architecture icons** ([templates.ts](src/features/diagrams/templates.ts), [TemplateModal.tsx](src/features/diagrams/TemplateModal.tsx), [iconCatalog.ts](src/features/diagrams/iconCatalog.ts), [BrandIcon.tsx](src/features/diagrams/BrandIcon.tsx), [DiagramToolbar.tsx](src/features/diagrams/DiagramToolbar.tsx), [ShapeNode.tsx](src/features/diagrams/ShapeNode.tsx), [Preview.tsx](src/features/diagrams/Preview.tsx)):
  - Added **42** structured, non-linear templates across 5 categories (Software Architecture, Cloud & DevOps, AI & Data Engineering, Backend & Distributed Systems, General Diagrams) with search, category tabs, live SVG previews, and one-click undoable insertion.
  - Added **55** curated architecture logos & infrastructure icons (cloud, frontend, backend, languages, data, DevOps, AI/ML, generic infra) with searchable category filter, click/drag-and-drop canvas placement, and SVG/PNG preview/export support. Updated [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Diagram & Voice polish**:
  - Auto-select newly duplicated/pasted nodes in [DiagramEditor.tsx](src/features/diagrams/DiagramEditor.tsx) and track `meta` in diagram `UndoManager`.
  - Fixed a real Escape-then-Enter bug caught in Chrome testing where pressing `Escape` during inline title editing left `cancelledRef` set to `true` and dropped the subsequent rename.
  - Added pulsing `Reconnecting…` indicator and `devicechange` listener in [Voice.tsx](src/features/voice/Voice.tsx).
  - Polished mobile `390px` diagram header metadata wrapping and resting inline title styling.

## Dependency changes

- **Removed** unused production dependencies: `clsx` (`2.1.1`) and `tailwind-merge` (`3.7.3`) in [package.json](package.json) and synced `pnpm-lock.yaml`.
- **Added**: **0** new dependencies (chose a 0-dep pure TS layered layout engine instead of `elkjs`).

## Bundle size before and after

| Asset / Bundle | Before (kB / gzip) | After (kB / gzip) | Delta (gzip) |
| --- | --- | --- | --- |
| `index-*.js` (app shell) | 559.08 / 161.61 | 559.09 / 161.62 | +0.01 kB |
| `DocumentEditor-*.js` | 738.08 / 232.95 | 740.93 / 233.78 | +0.83 kB |
| `DiagramEditor-*.js` (lazy) | 247.29 / 78.47 | 258.88 / 82.33 | +3.86 kB |
| `iconCatalog-*.js` (new lazy) | — | 12.26 / 4.40 | 0 kB at startup |
| `TemplateModal-*.js` (new lazy) | — | 36.75 / 9.38 | 0 kB at startup |
| `Voice-*.js` (lazy) | 7.14 / 2.88 | 7.52 / 2.96 | +0.08 kB |
| `livekit-client.esm-*.js` (lazy) | 645.54 / 171.10 | 645.54 / 171.10 | 0 kB |
| `index-*.css` | 45.53 / 9.68 | 50.39 / 10.50 | +0.82 kB |
| `DiagramEditor-*.css` | 15.85 / 2.66 | 15.85 / 2.66 | 0 kB |
| Worker dry-run upload | 1,500.95 KiB / 300.78 KiB | 1,514.93 KiB / 304.70 KiB | +3.92 KiB |

## Cloudflare compatibility

- `pnpm test:worker` passed inside `workerd`.
- `pnpm cf:dry-run` succeeded (`1,514.93 KiB` / `304.70 KiB` gzip) with `env.DOCUMENTS` Durable Object and `env.ASSETS` bindings.
- Zero incompatible Node dependencies added; browser bundle secret scan passed.

## Verification & test results

- `pnpm check` (`tsc --noEmit`, `eslint .`, `vitest run` 10/10, `vitest worker` 1/1, `vite build`, browser secret scan): **PASS**
- `pnpm test:integration` (workerd health, dual Hocuspocus sync, awareness, room isolation, read-only enforcement, reconnect, LiveKit audio-only token): **PASS**
- `pnpm test:e2e` (Playwright shell + two-browser node sync): **PASS** (2/2)
- `pnpm verify:voice` (two isolated browsers, bidirectional RTP audio bytes): **PASS**
- `node scripts/verify-repair.mjs` (16 real-Chrome workflows: doc CRUD, slash menu, drag shapes, arrow connect, move/resize, inline edit, guest edit/view link sharing without login, live sync, persistent LiveKit voice across writing/diagram, revocation, mobile): **PASS**
- Real-Chrome Phase 1.5 check (1080px paper, zero word counts, 42-template modal search/insert, lazy icon picker + Auto Layout, inline diagram title Escape/Enter + reload persistence + guest rename sync, 390px mobile zero overflow): **PASS**
- 50-node / 100-edge diagram stress test: `layoutGraph` unit test `<100ms`; real-Chrome import + render **321ms**, interactive drag **1390ms** (automated mouse steps): **PASS**
- Live desktop (`1440×900`) and mobile (`390×844`) screenshots inspected visually.

## Remaining issues

- Hosted Supabase migration `202612230003_application.sql` (`accept_document_invite` RPC and `document_versions.label`) is still pending manual SQL Editor execution on the hosted dev project; Worker fallbacks handle both cleanly.
- Plain HTTP non-localhost LAN origins (`http://192.168.1.11:5173`) block `getUserMedia()` in browsers; microphone publishing requires HTTPS or `localhost`. Human listening/device quality was previously confirmed working over a temporary `cloudflared` HTTPS tunnel.
- `.codex/config.toml` Supabase MCP ref (`ppfponykzvitdjifjasi`) differs from app API ref (`rtkqjxbaocypbxzllinh`).
- Live Groq AI prompt output was validated structurally via Zod/unit tests (`layoutGraph`); run one end-to-end live Groq generation check against real traffic during Phase 2 smoke testing.

## Phase 2 readiness

Ready to proceed to Phase 2 once:
1. `supabase/setup-development.sql` / `202612230003_application.sql` is applied and verified via `pnpm verify:supabase`.
2. Production secrets (`SUPABASE_*`, `LIVEKIT_*`, `GROQ_*`) and custom HTTPS domain are configured in Cloudflare Workers.
3. Optional: commit and push local Phase 1.5 changes when approved.

