# Legacy audit

Audited source: original worktree `/mnt/projects/writerflow/Collaborative-Editor`, commit `d7e15b1c9c676b2ccfba0824b86d6e2f7b61b106`. Its uncommitted README remains there. The rebuild is isolated on `rebuild/writerflow-v2`. No production service or database was contacted.

| Existing feature | Current implementation | Current problem | Replacement | Migration strategy | Phase |
|---|---|---|---|---|---|
| Auth | Supabase SSR + username@writerflow.local | Synthetic email and duplicated checks | Supabase browser Auth + verified Worker bearer token | Preserve auth users; define email recovery transition | 1 |
| Document CRUD | Next routes; fixed workspace; 30 recent docs | Admin GET/PATCH bypass membership; list ignores full membership | Hono + owner/member authorization | Preserve IDs, ownership and metadata | 1 |
| Rich text | Tiptap 2 StarterKit | HTML and Yjs diverge | Tiptap collaborative fragment | Decode newest Yjs first | 1 |
| Live text/cursors | Hocuspocus 2, Yjs awareness | Every signed-in user receives editor token | Hocuspocus in per-document DO | Import canonical snapshot once | 1 |
| Save | Browser HTTP full state and server full state | Competing latest-state writers and read-increment-upsert versions | Single DO incremental persistence | Stop old writes before cutover | 1 |
| Diagrams | Excalidraw entire scene in Y.Map | Full scene replaced on 120ms timer; binaries included | React Flow per-node/per-field Yjs maps | Preserve raw scenes; convert supported shapes; export unsupported | 1 |
| Templates | Blank, flowchart, process, mindmap, system | Tied to Excalidraw | Validated graph templates | No user data loss | 1 |
| AI | Groq JSON graph -> Excalidraw | Missing membership check; success fallback diagram hides failures | Worker authorized validated graph generation | Retain prompts only if users consent | 1 |
| Share | Copy authenticated URL | No grants/invites; URL effectively broad write access | Explicit members/invites | Reconfirm intended legacy sharing | 1 |
| Versions | Two snapshot tables; versions GET returns 501 | No list/restore UI | Immutable backups + owner restore | Import old versions without overwriting latest | 1 |
| PDF | jsPDF walks Tiptap JSON + PNG scenes | Formatting/page-size fidelity limited | Print stylesheet + SVG diagram previews | Preserve exported legacy artifacts | 1 |
| Offline | Memory fallback, status text | No durable client queue/recovery contract | y-indexeddb with explicit pending state | Keep local data until acknowledged | 1 |
| Deployment | Docker EC2 Nginx Actions main deploy | Rebuild could deploy accidentally | Single Worker with assets + DO | Disable old workflow on rebuild branch | 0/2 |

Verified issues: `hooks/use-collaboration.ts` writes full snapshots independently of `collaboration-server/src/persistence/supabase.ts`; both increment versions by read then write. `components/editor/editor-shell.tsx` manual save also posts a snapshot. `lib/collab/diagram-state.ts` sets a complete scene value. `components/diagram/diagram-canvas.tsx` includes scene files. `app/api/documents/[id]/route.ts` uses admin access after only sign-in; document SELECT RLS is permissive; token endpoint always issues editor. `app/editor/page.tsx` passes write access. Missing Yjs state load can silently become an empty in-memory document. Server maps do not have an explicit eviction policy. Saved UI is disconnected from durable confirmation.

Reference search found no application callers of `lib/db/collaboration.ts`, `createVersion`, or `store/ui-store.ts`. `express`, `cors`, `google-auth-library`, `pg` occur in standalone `newtest.js`/`test.js`; those scripts are absent from app scripts. External consumption cannot be conclusively disproved from a checkout: preserve originals in Git and do not erase external resources. Root package main=newtest.js is experimental metadata, not the Next entry point. Keep existing SQL history for recovery. Keep local environment files in original worktree. Current package locks resolve Next 14.2.35, React 18.3.1, Tiptap 2.27.2, Hocuspocus 2.15.3, Excalidraw 0.17.6 and Yjs 13.6.30.
