# WriterFlow 2.0 engineering instructions

Read this file and [docs/progress.md](docs/progress.md) before work. Read the relevant feature documentation in [docs/README.md](docs/README.md) before edits.

Purpose: a lightweight shared writing, architecture diagram and human voice workspace. Preserve WriterFlow's identity, user data and explicit document permissions.

## Stack and boundaries

React + strict TypeScript + Vite + Tailwind, selective shadcn primitives; Hono Worker serving assets/API, SQLite Durable Object per document, Yjs + matching Hocuspocus runtime/provider, Tiptap, React Flow, Supabase Auth/Postgres/Storage, Groq native fetch, lazy LiveKit client. No additional backend services without evidence and a documented decision. Phase 0 prepares foundations; Phase 1 implements the local product; Phase 2 deploys. Never deploy or run production migrations in Phase 0.

Browser code belongs in `src`, Worker code in `worker`, pure contracts in `shared`. Prefer existing utilities and focused feature modules. Avoid giant components, circular imports and speculative abstractions. Every dependency needs a purpose. Keep TypeScript strict and verify Worker APIs in workerd, not only Node.

## Invariants

- Yjs is the authoritative content model. One active document epoch routes to one deterministic Durable Object. See the Phase 1 report for current hosted migration gates. No browser snapshot writer or competing latest-content store.
- Persist incremental updates and acknowledge durability before showing Saved. Never silently load an empty document after a failed read.
- Diagram nodes and edges have independent shared records; never replace the whole diagram for an individual change. Viewport/pan/panels are local; cursors/selections are awareness. Asset binaries belong in Storage, never Yjs.
- Authorize HTTP, WebSocket, AI, asset and voice operations on the server. A document ID grants no access. Registered users authenticate via Supabase username/password; unauthenticated share-link visitors (`/s/:token`) authenticate via server-validated, revocable document-scoped share tokens mapped to internal confirmed guest Supabase sessions. Recheck/revoke room access as specified in permissions docs.
- Keep diagram, templates, architecture icons, layout, and voice engines lazy where practical. Voice transport is LiveKit audio only and independent from saving.
- Preserve legacy migration history and original content. New SQL is draft until tested in an isolated development database. Never expose secrets in browser bundles, logs, fixtures or commits.

## Development and verification

Use the pinned pnpm version in package.json. Commands: `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm cf:types`, `pnpm cf:dry-run`. Read package.json for exact implemented scripts. Run focused tests for changed behavior and required checks before declaring completion. Record executed results separately from targets and blockers. Update architecture/feature docs when behavior changes.

UI: compact contextual controls, readable typography, light/dark themes, keyboard access, reduced motion, mobile writing space. Performance budgets and fixtures are in docs/performance.md; never claim speed gains without measurements.

Project-scoped skills: workers-best-practices, workers-development, durable-objects, wrangler, supabase-postgres-best-practices, playwright in `.agents/skills`. MCP setup/status is in docs/skills-and-mcp.md; do not assume configured means connected. Official docs: developers.cloudflare.com/workers, developers.cloudflare.com/durable-objects, tiptap.dev/docs, docs.yjs.dev, reactflow.dev, supabase.com/docs, docs.livekit.io, console.groq.com/docs.

## Motion CLI instructions inherited from original session

If asked to run transitions-agent scan/fix: scan with `npx transitions-agent@latest --json`, report score/version, recognized component recipes and findings; always offer exactly Polish (`fix --yes`) and Revamp (`fix --mode revamp --yes`) and wait for choice before any fix. Never apply motion fixes manually instead. Hosted fixes need a license; offer signup if missing. Rescan after fixes. `init-ci` is CI setup only: relay printed options and run only the user's selection. No main-branch push or PR without explicit request. Keep fixes motion-only. Full source instructions remain in the original conversation.
