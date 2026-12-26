# WriterFlow 2.0

A collaborative writing and engineering diagram workspace with document voice rooms. The Phase 1 app runs locally. Hosted invitation and version history setup remains open.

## Run locally

Use Node 22 LTS (tested 22.23.4) and pinned pnpm 10.32.1. If pnpm is absent, use `npx pnpm@10.32.1` in place of `pnpm`.

```sh
git clone https://github.com/Pruthviraj141/Collaborative-Editor.git
cd Collaborative-Editor
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:5173 . Vite starts the React app, Hono API and local Cloudflare Durable Objects. Use a separate development Supabase project for authenticated workflows. Copy `.env.example` to `.env.local` and `.dev.vars.example` to `.dev.vars` when configuring development Supabase, AI and voice; see [environment](docs/environment.md). Never use production secrets for tests.

Apply the reviewed [development setup SQL](supabase/setup-development.sql) in the development project's SQL Editor and expose `writerflow` in Data API settings. Keep `writerflow_private` unexposed. Enable the local app origin in Auth redirect settings. Existing managed setups receive the additive Phase 1 migration through this same script.

Create an account with a unique username and password, or sign in with an existing username. Existing accounts created with an email can enter that email in the username field to retain access to their documents. The owner can invite another username to a document. Diagram generation and live voice use separately configured development providers. Check the [Phase 1 report](docs/phase-1-report.md) for workflows verified on the hosted development project and those still pending.

## Verification and next work

`pnpm check` runs static checks, focused tests and build. `node scripts/verify-browser-app.mjs` uses temporary hosted development Auth users for browser testing. With the local server running, `pnpm test:integration` exercises real Hocuspocus providers. See [testing](docs/testing.md) and package.json for other executable scripts. Cloudflare dry-run does not deploy resources.

Start with [AGENTS.md](AGENTS.md), [progress](docs/progress.md) and the [documentation index](docs/README.md). The [Phase 1 plan](docs/phase-1-plan.md) specifies the full local product; the [Phase 2 plan](docs/phase-2-plan.md) specifies deployment and production validation.

## Recovery

This rebuild lives on local branch `rebuild/writerflow-v2` in a separate worktree. Original committed source remains at `d7e15b1c9c676b2ccfba0824b86d6e2f7b61b106`; original checkout `/mnt/projects/writerflow/Collaborative-Editor` retains its uncommitted README. Legacy migrations remain untouched. Hosted verification used isolated fixtures. The old EC2 deployment workflow is removed from this rebuild. [Legacy audit](docs/legacy-audit.md) and [migration plan](docs/migration-plan.md) document content preservation.

## Production deployment & rollback

Redeploy the single Cloudflare Worker (`writerflow`) with static assets and Durable Objects:

```sh
pnpm install --frozen-lockfile && pnpm build && pnpm exec wrangler deploy --dry-run && pnpm exec wrangler deploy
```

To update Worker secrets without printing credentials, pipe a JSON payload to `pnpm exec wrangler secret bulk --name writerflow`.

To roll back to a previous Worker version:

```sh
pnpm exec wrangler deployments list --name writerflow
pnpm exec wrangler rollback <VERSION_ID> --name writerflow
```
