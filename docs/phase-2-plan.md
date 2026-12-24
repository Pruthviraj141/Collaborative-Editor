# Phase 2 production blueprint

Research checked 2026-12-23. Refresh quotes and account limits immediately before purchase/deployment; these are budget estimates, not unlimited-free claims. Phase 0 creates no resources.

## Topology and prerequisites

First choice: one Cloudflare Worker with Vite static assets/Hono API, SQLite DO per document, Supabase Auth/Postgres/private Storage, LiveKit Cloud audio and Groq fetch. Conditional fallback: Worker frontend/API plus small EC2 Hocuspocus only after a documented platform failure; Vercel only for a demonstrated specific advantage. The [Phase 1 report](phase-1-report.md) records the open local gates. Apply the reviewed additive application migration to the correct development project and verify invitation redemption, checkpoint creation and epoch restore end to end before production. Review retention for inactive epochs and private objects.

## Limits and costs

| Service | Verified reference and constraint | Budget consequence |
|---|---|---|
| Cloudflare Workers | [pricing](https://developers.cloudflare.com/workers/platform/pricing/): paid minimum $5/month; [limits](https://developers.cloudflare.com/workers/platform/limits/): 128MB memory, free 10ms CPU/request and 100k requests/day; current docs list 64MiB Worker size | Keep actual dry-run bundle below current account limit; measure startup/CPU; static assets and API have separate usage treatment. |
| Durable Objects | [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/): paid includes 1M requests and 400k GB-s, excess $0.15/M requests and $12.50/M GB-s. [limits](https://developers.cloudflare.com/durable-objects/platform/limits/): SQLite per object 10GB, free account 5GB, received WS message 32MiB, SQL row/BLOB 8MB | Enforce much smaller app messages and bounded checkpoints. Nonhibernating sockets incur duration continuously; free is not a guaranteed production tier. |
| Supabase | [pricing](https://supabase.com/pricing): Free 500MB DB, 1GB files, 5GB egress; Pro from $25/month, 8GB DB and 100GB files, backups included. Free projects may pause | Use Pro for reliable production; avoid duplicate content writes and public assets. |
| LiveKit | [pricing](https://livekit.com/pricing): Build $0, 5,000 participant minutes/100 concurrent connections; Ship from $50/month with 150,000 minutes then $0.0005/min. [quotas](https://docs.livekit.io/deploy/admin/quotas-and-limits/) | Three people for one hour consumes 180 participant minutes. Realtime audio needs no agent/inference add-ons. |
| Groq | [limits](https://console.groq.com/docs/rate-limits), [structured output](https://console.groq.com/docs/structured-outputs) | Model/org token and request caps vary. Budget token charges using selected model quote and per-user allowance; no fixed free guarantee. |

Personal pilot example: 20 room-hours/month = about 9,216 GB-s at 128MiB; low request/storage use may fit included allowances. Paid Worker $5 + free Supabase/LiveKit + capped AI can start near $5-$15/month, but paused DB and no production SLA make this a pilot estimate. Small team example: 1,000 aggregate room-hours/month = 460,800 GB-s before inclusions; duration excess is roughly $0.76 before billing rounding/other dimensions. Budget Worker ~$5-$15 + Supabase $25 + LiveKit $0 if within Build limits or $50 Ship + AI ~$5-$20 = roughly $35-$110/month, plus domain/taxes/egress/overages. 10 continuously active rooms approach 3.36M GB-s/month and about $37 duration overage: idle-room behavior must be measured. Aggregate simultaneous room-hours are not participant-hours.

## Deployment sequence and acceptance

1. Create isolated staging bindings first. Configure Worker name, asset routing, SQLite class migration and pinned compatibility date; retain existing binding IDs. Never delete/rename a class casually.
2. Create production Supabase project only with user authorization. Apply reviewed v2 migrations, run role/Storage tests and configure Auth site/redirect URLs. Separate production from development keys.
3. Store Worker secrets through provider tooling; browser receives only publishable configuration. Restrict APP_ORIGIN and WSS upgrade origins. Configure Groq usage cap and LiveKit audio grants.
4. Run [legacy migration](migration-plan.md) with backup/freeze/pilot validation. Verify counts, assets, Yjs checkpoints, owner mappings and unsupported diagram reports before traffic cutover.
5. Configure custom domain in Cloudflare DNS/Worker route, confirm HTTPS/WSS and Auth callbacks. No manual Nginx TLS path in primary topology.
6. Deployment automation runs frozen install, typecheck, lint, runtime/provider/browser tests, build and dry-run before reviewed publish. Keep legacy EC2 workflow disabled. Stage with synthetic docs then gradual traffic.
7. Verify two users edit text/diagrams, reconnect/restart recovery, viewer/outsider denial, restore, assets, PDF and real audio on desktop/mobile/restrictive network. Token verification alone is insufficient for voice.
8. Configure redacted error logs, failure alerts, request/CPU/DO duration/storage budgets, LiveKit usage and Groq rate-limit alerts. Track save-ack latency and backup age.
9. Schedule coordinated version backups, retention and periodic restore drills. DO corruption must not silently initialize blank content. Document RPO/RTO based on measured backup cadence, not marketing promises.
10. Rollback retains previous Worker version and compatible schema/bindings; database changes are additive first. Freeze writes before restoring a backup, reconcile post-backup edits, validate and reopen. Do not use code rollback to assume state rollback.

Production acceptance records real domain, runtime version, migrations/checksums, test accounts/roles without credentials, measured bundle/latency/cost, backup restore rehearsal and outstanding failures.
