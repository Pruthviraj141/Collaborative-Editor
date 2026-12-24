# Architecture

The Phase 1 implementation and its verified workflows are recorded in the [Phase 1 report](phase-1-report.md).

```mermaid
flowchart LR
 B[React/Vite browser] -->|same-origin HTTPS| W[Hono Worker + static assets]
 B -->|WSS document ID| D[SQLite Durable Object / document]
 W --> S[Supabase Auth / metadata / RLS / Storage]
 D -->|coordinated backups| S
 D --> H[Hocuspocus + Yjs]
 W --> G[Groq native fetch]
 W -->|room token| L[LiveKit Cloud]
 B -->|audio WebRTC| L
```

One package, browser modules in src, runtime code in worker, environment-neutral contracts in shared. No Next/Express/Redis or extra collaboration service. The document ID and active content epoch resolve to one Durable Object. Its SQLite log alone persists current collaborative content. Restoring an immutable checkpoint seeds a fresh epoch and switches the database pointer. The previous room disconnects and its cached edits retain their original epoch. Supabase contains access metadata and immutable controlled backups, never a competing latest snapshot. Assets are private Storage objects referenced by ID. Voice transport belongs to LiveKit.

Hocuspocus must run via its connection handler, not server.listen. Never enable hibernation unless all provider connection/awareness state can be restored. Ordinary accepted sockets incur duration cost. A Cloudflare-native Yjs alternative is the first fallback only after documenting a failed real integration; EC2 Hocuspocus is second. No fallback is approved silently.

See [collaboration](collaboration.md), [persistence](persistence.md), [permissions](permissions.md), [deployment](deployment.md). The authenticated application is at the root URL. Loopback development diagnostics are at `/__diagnostics`.
