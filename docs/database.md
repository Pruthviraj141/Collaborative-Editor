# Database draft

Status: Phase 0 schema draft. No production database was contacted or changed. SQL lives in `supabase/drafts/202612230001_writerflow_v2.sql`, outside the automatically applied migration chain. The six original migration files remain unchanged for recovery. A disposable database test is in `supabase/tests/authorization.sql`.

The isolated `writerflow` schema contains profiles, documents, document_members, document_invites, document_versions and document_assets. It has no mandatory workspace. A document has exactly one owner, represented by `documents.owner_id`; members contain editor/viewer roles only. Foreign keys preserve document relationships. All six tables use RLS. Security-definer membership lookup in the unexposed `writerflow_private` schema avoids policy recursion, uses an empty search path and derives identity from `auth.uid()`.

`permissions_version` increments when a membership changes or a document is archived. Phase 1 must send that revision to the room and disconnect or downgrade affected sessions; database counters alone do not revoke an already open socket. `content_epoch` supports restore boundaries: a restored document must not merge stale pre-restore IndexedDB content automatically.

Postgres stores metadata, roles, invitation records and immutable version/asset references. It is not a second latest-content writer. The Durable Object owns live content. Version rows point to private Storage objects containing controlled backups with checksums, byte count, schema version, epoch and durable sequence. Uploaded binaries remain outside Yjs. Asset metadata caps a single upload at 10 MiB for the initial policy; the upload endpoint must enforce this before accepting data.

Invites store only a hash of the random token, normalized email, role and expiration. Acceptance must atomically lock and consume an invite for the authenticated intended email. That RPC and upload/backup orchestration are Phase 1 work. Browser grants intentionally do not allow invite creation, backup writes or asset writes. Profile discovery for collaborator display must use authorized document context; profiles currently expose only the caller's row.

## Local application and rollback

1. Use a fresh local Supabase instance or disposable development project. Never point test commands at production.
2. Review the draft, then execute `psql "$WRITERFLOW_LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/drafts/202612230001_writerflow_v2.sql`.
3. Execute `psql "$WRITERFLOW_LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/authorization.sql`. It uses fixed UUIDs and rolls back all fixture changes; use an empty development database to avoid fixture collisions. A real Supabase fixture may need additional required auth fields for the selected GoTrue schema.
4. Configure PostgREST to expose `writerflow` only after RLS tests pass; never expose `writerflow_private`. Use `.schema('writerflow')` for clients. Exposing the schema is a separate provider configuration action, not done by this draft.
5. For a disposable database only, rollback by dropping `writerflow` then `writerflow_private` with cascade after exporting any development data. This destroys v2 development data and is not a production rollback recipe.

Storage buckets and policies remain Phase 1 work. Until implemented, use Worker-mediated authorized asset/version access and do not publish a public bucket. Deleting a database asset row does not delete its Storage object; cleanup must be coordinated. Owner account deletion is restricted while documents exist to avoid silent data loss; transfer/export/deletion policy needs a deliberate product flow.

## Verification

No local `psql`, PostgreSQL server or Supabase CLI was present. Docker executable exists but its daemon socket is unavailable. Full local Supabase/PostgREST/Storage verification is BLOCKED. See `testing.md` and the Phase 0 report for any additional isolated PostgreSQL-compatible test results. The draft migration and RLS assertions passed in PGlite 0.6.4 (PostgreSQL WASM) with a minimal `auth.users`/`auth.uid()` fixture. Reproduce without adding an app dependency:

```sh
npm install --prefix /tmp/writerflow-db-check --no-audit --no-fund @electric-sql/pglite@0.6.4
node supabase/tests/isolated-pglite.mjs /tmp/writerflow-db-check/node_modules/@electric-sql/pglite/dist/index.js
```

This creates an in-memory isolated database, applies the draft and executes the rollback fixture. Passing isolated SQL fixtures does not prove Supabase service configuration or Storage policies.

See [permissions](permissions.md), [migration plan](migration-plan.md), [persistence](persistence.md).
