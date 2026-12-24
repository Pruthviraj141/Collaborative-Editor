# Verification plan

Executed results belong to [Phase 0 report](phase-0-report.md), never inferred from installation/build. Unit tests cover schemas, authorization decisions, handle geometry, graph mutation, version epochs and token claims. Official Workers runtime tests cover Hono routes, DO initialization/storage, binary WebSockets and token signing. Real provider integration must use two Hocuspocus providers: shared text concurrent convergence, awareness, read-only rejection, isolation, disconnect/reconnect and content after actual local runtime restart.

Browser Playwright tests cover shell/diagnostics, two users editing, node drag with edge following, mobile keyboard/controls, and production diagnostics exclusion. Node-only Yjs tests cannot establish Worker compatibility. SQL policy tests require local Postgres/Supabase or isolated development fixture; source inspection alone is not a policy execution pass.

Phase 1 gates: owner/editor/viewer/outsider matrix on every route and socket, revoked-session closure, crash durability, restore epoch mismatch, indexedDB recovery, export fidelity, AI invalid output, mic denial and leave cleanup. Phase 2 adds real Cloudflare/Supabase/LiveKit smoke and restore rehearsal.

Run typecheck/lint/focused tests/build after relevant changes; avoid repeated full suites absent new risk. Never use real production credentials in test fixtures. Track skipped/blocked tests separately from passed assertions.

## Executable Phase 0 commands

Use `pnpm check` for typecheck/lint/unit/official Workers runtime/build. Start `pnpm dev` in another terminal, then run `pnpm test:integration` and `pnpm test:e2e`. Playwright currently uses `/usr/bin/google-chrome`; adjust its executablePath or install compatible Chromium on another machine. For process recovery, run `node scripts/restart-persistence.mjs write`, stop the local dev process, start `pnpm dev` with the same worktree/storage, and run `node scripts/restart-persistence.mjs read`. Use only local prototype data. `pnpm cf:types` and `pnpm cf:dry-run` validate Cloudflare configuration without publishing. Run isolated SQL as documented in database.md. Actual counts, measurements and warnings are in phase-0-report.md.
