# Deployment boundary

Phase 0 provisions nothing. Phase 1 runs local Vite + official Cloudflare runtime. Phase 2 deploys one Worker project serving assets/API with SQLite-backed document DO binding, Supabase and LiveKit Cloud. No Docker required for hosting. Declare new_sqlite_classes migration before first DO deployment; class rename/deletion is data-sensitive. Pin compatibility date and test binary frames before changing it.

No normal Worker global stores shared documents. Hocuspocus integration uses runtime connection APIs; no Node listen process. Ordinary accepted WebSockets keep objects active; hibernation remains disabled until reconnect/connection-state behavior is verified. Monitor wall-clock DO usage. See [Phase 2](phase-2-plan.md).

## Supabase production schema review

The files in `supabase/migrations/000*.sql` belong to the original app. WriterFlow 2.0 reads the `writerflow` schema, with helpers in `writerflow_private` and private asset and version buckets. Its ordered SQL is in [drafts](../supabase/drafts). Keep the existing migration ledger and application data.

1. Confirm the production project ID, create a backup, and run [production-preflight.sql](../supabase/production-preflight.sql) in its SQL Editor. Check that RLS is enabled on the app tables and that both buckets exist and are private.
2. For a **fresh and empty** WriterFlow schema, review and apply `202612230001_writerflow_v2.sql`, `202612230002_storage.sql`, then `202612230003_application.sql` in order. The generated setup file is for managed development installs.
3. For an **existing v2 project**, skip the base schema. If both the label and RPC are absent and the earlier schema and bucket checks match, review and apply [202612230003_application.sql](../supabase/drafts/202612230003_application.sql). If the objects are partially present, check the ledger and apply only the missing statements from that draft in a transaction. Use its matching revoke and grant statements if creating the RPC. Review the reported `document_read` policy against the draft before changing it. The current Worker has a compatibility path for the missing label and uses server-validated invite redemption.
4. Expose only `writerflow` in Supabase's Data API settings. Leave `writerflow_private` unexposed. Re-run the preflight, then check membership, a private asset, and checkpoint creation and restore with fixtures in a separate development project.

This review compares the repository SQL to the Worker. It does not inspect or change production data.
