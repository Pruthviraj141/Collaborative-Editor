# Collaboration protocol

One authenticated Hocuspocus provider per opened document, one Y.Doc, one deterministic document DO. Shared content is the Tiptap fragment, metadata map and logical diagram namespace. The prototype physically uses deterministic top-level `diagram:<id>:nodes` and `diagram:<id>:edges` maps with per-entity nested field maps; see diagram-data-model.md. Awareness carries name/color/cursors/temporary selection and optional drag previews; it is untrusted and nondurable. Reuse the same Y.Doc with y-indexeddb.

```mermaid
sequenceDiagram
 Browser->>Worker: authenticated document open
 Worker->>Supabase: verify user and membership
 Worker-->>Browser: role + short room credential
 Browser->>DO: WSS /collab/documentId
 DO->>DO: load checkpoint + updates (fail closed)
 DO->>Browser: Hocuspocus sync / awareness
 Browser->>DO: incremental Yjs update
 DO->>DO: persist authoritative update
 DO-->>Browser: durable acknowledgment
```

Production token is document/user/role/expiry/revocation-version scoped. DO must validate independently; external clients cannot inject trusted headers. Read-only connections must reject write-bearing protocol messages, not just hide UI. Membership changes increment an authorization epoch; Worker notifies the DO and closes revoked sessions; short credential expiry bounds missed notifications. Recheck on reconnect.

Binary frame adapter normalizes ArrayBuffer, views and Blob where returned by selected compatibility date. Record runtime tests before accepting it. Hocuspocus control frames stay separate from WriterFlow durability acknowledgments; sync/connect events do not mean saved. Disconnect destroys listeners/provider and clears awareness without deleting queued content. See [persistence](persistence.md) and [offline recovery](offline-recovery.md).
