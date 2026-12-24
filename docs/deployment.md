# Deployment boundary

Phase 0 provisions nothing. Phase 1 runs local Vite + official Cloudflare runtime. Phase 2 deploys one Worker project serving assets/API with SQLite-backed document DO binding, Supabase and LiveKit Cloud. No Docker required for hosting. Declare new_sqlite_classes migration before first DO deployment; class rename/deletion is data-sensitive. Pin compatibility date and test binary frames before changing it.

No normal Worker global stores shared documents. Hocuspocus integration uses runtime connection APIs; no Node listen process. Ordinary accepted WebSockets keep objects active; hibernation remains disabled until reconnect/connection-state behavior is verified. Monitor wall-clock DO usage. See [Phase 2](phase-2-plan.md).
