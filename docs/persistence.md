# Authoritative persistence

Decision: SQLite-backed DO owns incremental Yjs content. Supabase-only persistence was considered: it simplifies cross-service backups but introduces network writes and room serialization coordination. DO storage keeps room ownership and durable order together; export/backup remains required for disaster recovery.

Planned SQL inside each object: `updates(sequence INTEGER PRIMARY KEY, payload BLOB, received_at INTEGER)` and `checkpoint(id=1, sequence, payload, schema_version)`. On accepted update, append bytes transactionally before acknowledging that update. Prefer immediate durable append initially; batching requires delaying acknowledgments until the batch is durable. Persist an idempotent client update identifier or state-vector frontier so reconnect retries can be acknowledged safely. Yjs update application is idempotent; metadata counters alone are insufficient.

Compact only after a threshold (initial target 500 updates or 1 MiB log), writing checkpoint and deleting covered log rows in one transaction. Bound room/document/message sizes. Initialization replays checkpoint then remaining updates; corruption/load failure blocks editing and surfaces recovery, never creates an empty replacement.

A save acknowledgment identifies client changes by update ID or confirms an included state-vector frontier. The browser displays Saved only when its pending changes are covered. Implement and test this fully in Phase 1; a prototype may validate append/replay without completing the product protocol.

One DO alarm schedules immutable Supabase version backups with idempotent version keys and bounded retry/backoff. Never have a browser snapshot POST. Owner restore freezes room mutations, creates a pre-restore backup, validates snapshot and schema, creates a new content epoch, replaces authoritative state transactionally, disconnects clients and requires rejoin. Old offline updates must not merge into a restored epoch automatically.

Test crash before/after append, duplicate resend, interrupted compaction, missing/corrupt state, restart, failed backup, owner restore and stale reconnect. See [migration](migration-plan.md).
