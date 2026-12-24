# Phase 1 local application

## Authentication update

The current application uses a single welcome screen with username and password. The Worker creates a server-controlled internal Supabase Auth email for each case-insensitive username and confirms the account; the browser receives and persists only Supabase session tokens. Existing email accounts can sign in by entering their email in the username field. Document invitations now accept usernames and retain existing email compatibility. A per-IP Durable Object limiter allows 12 attempts per 10 minutes. `pnpm verify:auth` passed with a temporary hosted account for creation, reload/session restoration, logout, sign-in from a second browser context, document ownership and duplicate-name rejection. The temporary account/document were cleaned up. Username invitation redemption has not been rerun against the hosted schema. Email-based password recovery was removed from the UI, and username-only accounts currently have no self-service password recovery.

Run `pnpm dev` from `/mnt/projects/writerflow/writerflow-v2` and open **http://localhost:5173**. The rebuild is on `rebuild/writerflow-v2`. Production deployment belongs to Phase 2.

## Implementation and evidence

| Workflow | Status | Evidence |
| --- | --- | --- |
| Local runtime and dashboard | PASS | Real Cloudflare workerd, hosted Auth sign-in, authenticated dashboard and browser document creation. Desktop and 390 px mobile sign-in, desktop light/dark dashboard, mobile writing and mobile diagram screenshots inspected. |
| Hosted database and private Storage roles | PASS | `pnpm verify:supabase` exercised all six tables, owner CRUD, editor/viewer reads, outsider isolation, write rejection, asset upload/read restrictions, membership revocation and cleanup. Hosted catalog indexes and policy definitions have not been inspected via SQL. |
| Collaborative writing and saving | PASS | Independent owner/editor/viewer browser contexts, concurrent text, viewer read-only, server durability acknowledgment, offline changes reaching the second browser on reconnect and viewer revocation. Real Hocuspocus provider tests additionally cover awareness and room isolation. |
| Collaborative diagrams and export | PASS for exercised workflows | Shared template insertion in two browsers and node movement with remote edge geometry updates. PDF/PNG/SVG/JSON files generated. Text extracted from the PDF included document text and the diagram's Browser, API and Database labels. |
| Hosted voice | PASS for synthetic transport | A browser joined and left a real document-scoped LiveKit room from the app. Two isolated Chrome participants also exchanged microphone-only synthetic audio in both directions. Human listening and physical device quality remain untested. |
| AI provider | PASS for browser generation | The authenticated Worker returned HTTP 200 from the configured Groq model. The browser inserted the result into Yjs and opened the generated nodes in React Flow. |
| Invitation redemption | BLOCKED on hosted schema | The additive SQL implements atomic email-bound redemption and prevents replay. The tests passed against isolated PostgreSQL-compatible fixtures. Hosted link redemption still needs the application migration. Browser collaboration used temporary direct development memberships. |
| Checkpoints and restore | BLOCKED on hosted schema | The Worker stores immutable private checkpoints, checks their digest, keeps a pre-restore backup and switches to a newly seeded epoch. Hosted `document_versions.label` returned PostgreSQL `42703`, proving the Phase 1 migration has not been applied there. The end-to-end version workflow remains unverified. |
| Username account creation and returning login | PASS for exercised flows | Real hosted account created and confirmed server-side. Browser test passed session restoration, logout, second-context sign-in and case-insensitive duplicate rejection. Self-service password recovery is unavailable. |

The main application runs under the original one Worker architecture. The current epoch's Durable Object is the only writer for Yjs document state. Tiptap binds to the shared fragment. Diagram node and edge fields use independent Yjs maps. The save indicator waits for provider sync and a server acknowledgment after Durable Object storage sync. IndexedDB scopes drafts by user, document and epoch. The current document must be authorized online before opening. A disconnected open tab can continue editing and can download a recovery copy. An offline reload and visual import of a recovery copy remain incomplete.

Development diagnostics are at `/__diagnostics`. The former local prototype room IDs and routes remain available only in loopback development for integration and restart checks. The production editor's UUID rooms require Supabase identity and document access.

## Hosted setup gate

Apply [setup-development.sql](../supabase/setup-development.sql) from SQL Editor in the confirmed development project. It adds the reviewed [Phase 1 migration](../supabase/drafts/202612230003_application.sql) to the existing checksum ledger. The registered Supabase MCP points to a different ref and did not provide authenticated SQL access to the configured target. Project Data API verification used the configured development app endpoint.

## Verification and remaining work

The browser harness runs with `node scripts/verify-browser-app.mjs`. Set `WRITERFLOW_TEST_LIVE_SERVICES=1` to include the real Groq generation and application voice join checks. `pnpm verify:voice` runs synthetic audio independently. `pnpm check` runs strict TypeScript, lint, unit tests, the Workers runtime test and build. Deployment dry run publishes nothing.

The diagram engine includes editable shapes and architecture symbols, freehand strokes, connection handles, straight and orthogonal routing, waypoint inspection, labels, layer order, zoom, snap, drag and resize, templates, history and exports. Full diagram parity remains incomplete. Image nodes, frame parenting, group style presets, drag editing of waypoints and accurate export of all connector routes remain open. Mobile screenshots cover core layouts. Screen-reader, touch keyboard and performance tracing are pending.

Measured gzip sizes are 161.41 kB for initial browser JS, 223.45 kB for the additional document editor chunk, 64.28 kB for the diagram chunk and 171.10 kB for the LiveKit SDK. The Worker dry run reported 295.74 KiB gzip. These are bundles, with no measured typing latency or canvas FPS. Rollup reports large Tiptap and LiveKit chunks, both loaded on demand. The Workers test retains the upstream optional `bufferutil` warning.


Executed checks include strict TypeScript, lint, three unit tests, the Workers runtime test, real provider integration, two Playwright diagnostic tests, hosted Supabase RLS and Storage verification, browser application workflows, two-client synthetic audio, production build, browser secret scan and dry run. The browser runs used temporary hosted development fixtures and cleaned them up. No production deployment or push occurred.

Browser artifacts from executed runs: `/tmp/writerflow-app-FEuryv` and `/tmp/writerflow-app-A1TOrH`. They contain responsive screenshots and document and diagram export samples. Use the app harness for a fresh run.
