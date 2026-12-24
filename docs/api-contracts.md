# API contracts

Phase 0 health/diagnostics/room prototype endpoints are implemented only as identified in worker/index.ts. The table below is the Phase 1 product contract; do not mistake planned routes for working application features. All bodies validate shared Zod schemas; requests use same-origin paths, verified Supabase bearer JWT and explicit document authorization. Error envelope: `{error:{code,message,requestId}}`; 401 invalid session, 403 insufficient role, 404 missing/inaccessible document according to disclosure policy, 409 epoch/conflict, 413 too large, 429 rate limit, 503 unavailable.

| Method/path | Permission | Input/output |
|---|---|---|
| GET /api/health | Public | Runtime health/version; no secrets or private provider state |
| GET /api/documents | Authenticated | Cursor/limit and own/shared filter -> authorized summaries |
| POST /api/documents | Authenticated | title -> document metadata/owner |
| GET /api/documents/:id | Member/owner | metadata, role, permission revision, content epoch |
| PATCH /api/documents/:id | Owner for archive; writer for permitted metadata | validated metadata, never content snapshot |
| DELETE /api/documents/:id | Owner | controlled archive/delete policy and room closure |
| GET/POST/DELETE /api/documents/:id/members | Owner | current members, role changes/revoke; notify DO |
| POST /api/documents/:id/invites | Owner | intended email/role/expiry -> delivery/link; hash token at rest |
| POST /api/invites/accept | Intended authenticated account | single-use invite token -> membership |
| POST /api/documents/:id/collab-token | Owner/editor/viewer | short room credential with role/revision/epoch |
| WSS /collab/:id | Independently verified room credential | Hocuspocus binary sync/awareness + durable ack control message |
| POST /api/documents/:id/ai-diagram | Owner/editor | bounded prompt -> validated graph preview; no mutation before Apply |
| POST /api/documents/:id/voice-token | Owner/editor | audio-only room token/LiveKit URL |
| GET /api/documents/:id/versions | Member/owner | cursor -> immutable versions |
| POST /api/documents/:id/versions/:version/restore | Owner | confirmed restore -> new epoch; pre-restore backup |
| POST /api/documents/:id/assets | Owner/editor | bounded validated upload -> private asset ID |
| GET /api/documents/:id/assets/:assetId | Member/owner | authorized bytes or short-lived signed URL |

Authorization, role changes, invite acceptance and restore are server-owned operations. Durable save acknowledgment includes update identity/frontier and epoch; protocol must be specified/tested before Saved appears. Provider SDK exceptions map to typed errors rather than fabricated success. Export happens locally using authorized content/assets. See database.md, permissions.md, collaboration.md and persistence.md.
