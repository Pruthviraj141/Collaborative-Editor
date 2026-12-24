# Document authorization

An authenticated identity plus explicit document membership grants access. Knowing a document ID grants nothing. Supabase JWT verification must validate signature, issuer, audience and expiry using the provider's supported verification method; decoding claims alone is insufficient.

| Operation | Owner | Editor | Viewer | Outsider |
| --- | --- | --- | --- | --- |
| Read text/diagrams/assets/version list | Yes | Yes | Yes | No |
| Edit text/diagrams; generate AI diagram | Yes | Yes | No | No |
| Join/publish document voice | Yes | Yes | No (initial product policy) | No |
| Invite/remove/change member roles | Yes | No | No | No |
| Archive/delete/restore | Yes | No | No | No |
| Rename | Yes | Yes through authorized Worker | No | No |

The initial viewer voice policy is explicit denial; changing it requires coordinated API, token and UI changes. An owner role is derived only from `documents.owner_id`. A member cannot assign themselves owner. The migration grants owner direct metadata updates but editor renaming goes through the Worker so archive/ownership/revision fields cannot be changed accidentally. Ownership transfer is not exposed by this draft.

## Enforcement contract for Phase 1

The Worker resolves a caller's role before every protected HTTP action and before issuing room capability tokens. The room validates its document scope, role, expiry and permission revision, rejects mutations from read-only clients and accepts no arbitrary browser-provided role. AI generation, LiveKit grants, asset reads and version recovery use the same capability matrix. LiveKit tokens may permit only microphone audio; the media service does not decide document access.

Membership mutation increments `permissions_version` in Postgres via trigger. The Worker must notify the corresponding Durable Object immediately, close revoked connections, and re-check membership periodically or at token renewal to cover notification failure. Existing short-lived media tokens need a LiveKit participant removal/update action on revocation; token expiry alone is insufficient for immediate revocation. The Phase 0 collaboration prototype is not production authorization.

RLS is defense in depth for user-scoped PostgREST requests. Service credentials bypass RLS, so every service-role path must have explicit server authorization and accept only validated document identifiers. Never accept user IDs, owner IDs, role grants, object paths or version identities as trusted browser assertions. Bind uploads and signed downloads to database asset records and the verified document membership.

The SQL draft intentionally denies anonymous access and uses a non-exposed security-definer lookup to avoid circular policies. Read tests cover outsider, viewer, editor and owner; future database tests must also cover invitation replay, direct REST bypass, owner mutation restrictions, cross-document assets and concurrent permission changes. See [database](database.md) for test commands and verification limits.
