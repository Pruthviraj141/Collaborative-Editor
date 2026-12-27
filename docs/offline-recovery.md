# Offline and save states

Phase 1: y-indexeddb persists local Y.Doc under user/document/content-epoch scope. Never store secrets or binary assets there. Closing a page retains unsent edits; explicit sign-out offers pending-change export and clears sensitive cached documents according to policy. Browser quota failure is visible.

Connecting means no authorized room yet; Connected means transport ready; Saving means local changes not durably acknowledged; Saved means all local changes covered by server acknowledgment; Offline means no transport and edits remain local; Reconnecting means retry is active; Save failed means transport may work but persistence failed; Read only means server forbids mutations.

On reconnect refresh auth/role, check content epoch, sync Yjs differential updates and await durability ack. Revoked users cannot upload queued changes; provide a local export instead. A restore epoch mismatch prompts recovery/export rather than silently merging superseded edits. Network status is only a hint; real connection events drive state. Retry with bounded exponential backoff/jitter; avoid duplicate providers.

Acceptance: two users edit offline, reload one browser, reconnect and converge; kill room runtime then recover; revoke one user and prove offline updates cannot bypass permissions. See [testing](testing.md).

On sign-out, WriterFlow removes this account’s IndexedDB copies only if their serialized content matches a recorded durable acknowledgment. Caches that contain unconfirmed edits, copies in use in other tabs, and older caches without proof of a durable save are retained and reported. Open those documents under the same account and let them synchronize before signing out again. Other accounts’ caches are outside this cleanup.
