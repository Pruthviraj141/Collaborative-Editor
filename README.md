<div align="center">
  <img src="public/writerflow-logo.gif" alt="WriterFlow" width="76" height="76" />
  <h1>WriterFlow 2.0</h1>
  <p>
    <strong>Write together, sketch architecture diagrams, and talk live in one workspace.</strong><br />
    No tab juggling, no separate meeting links, and 1-click guest collaboration with zero login wall.
  </p>
  <p>
    <a href="https://writerflow.pruthvi141.workers.dev"><strong>Open Live App</strong></a> ·
    <a href="#features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#run-locally">Run Locally</a>
  </p>
</div>

---

## Why WriterFlow

Most teams split one idea across three separate tools — a document editor, a diagramming canvas, and a video call tab. **WriterFlow** unifies real-time rich-text writing, an interactive diagram workspace, and low-latency voice rooms inside a single shared link backed by Cloudflare Workers + SQLite Durable Objects.

---

## Features

- **Multiplayer Documents (Tiptap + Yjs):** Real-time collaboration with live cursors, slash commands (`/diagram`), tables, version checkpoints, offline IndexedDB recovery, and inline diagram previews.
- **Interactive Diagrams & Smart Pen (React Flow):**
  - Smooth natural freehand ink and proportional `Shift`-resizing with attached smart connectors.
  - **Offline Smart Pen:** Automatically converts rough rectangles, triangles, circles, lines, and handwritten characters/short words into editable shapes and text via a lazy-loaded local **EMNIST** Web Worker (`public/models/emnist-balanced.bin` — zero external AI APIs), with single-step `Undo`.
  - **AI Diagrams & Templates:** Prompt-to-architecture generation (Groq + deterministic Sugiyama layout), 40+ templates, 55+ tech logos, and an independent **Light / Dark** canvas toggle per user.
- **Built-in Live Voice (LiveKit):** Join or mute audio directly inside any document and switch seamlessly between writing and diagramming without dropping the call.
- **1-Click Guest Sharing (`/s/:token`):** Share revocable view or edit links so guests can collaborate immediately without creating an account.

---

## Architecture

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Tiptap, React Flow |
| **Edge API & Sync** | Hono on Cloudflare Workers, Hocuspocus + Yjs on SQLite Durable Objects |
| **Auth, DB & Assets** | Supabase Auth, Postgres with Row-Level Security (`writerflow` schema), private Storage |
| **Voice & AI** | LiveKit client/server tokens (direct media), Groq server-side diagram generation |
| **Demo Video CI** | Remotion (60fps), Playwright dual-browser capture, Kokoro-82M TTS, `faster-whisper` captions |

### Repository Layout

- `src/` — React frontend (workspace, Tiptap editor, React Flow diagram canvas, LiveKit voice bar)
- `worker/` — Cloudflare Worker HTTP API, Hocuspocus collaboration room DO, auth, sharing, AI proxy
- `shared/` — Pure TypeScript contracts, Zod graph schemas, deterministic auto-layout
- `supabase/` — Schema migrations, development setup (`setup-development.sql`), RLS tests
- `demo-video/` — Isolated Remotion 60fps demo video project rendered via GitHub Actions

---

## Run Locally

Requires **Node 22 LTS** (`>=22.12 <23`) and **pnpm 10.32.1** (`npx pnpm@10.32.1` works if pnpm is not installed globally).

```sh
git clone https://github.com/Pruthviraj141/Collaborative-Editor.git
cd Collaborative-Editor
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://localhost:5173** — Vite runs the frontend alongside the Hono Worker and local Durable Objects.

For authenticated features, AI diagrams, and voice in development:
1. Copy `.env.example` to `.env.local` and `.dev.vars.example` to `.dev.vars` (see [docs/environment.md](docs/environment.md)).
2. Run [supabase/setup-development.sql](supabase/setup-development.sql) in a dedicated **development** Supabase project and expose the `writerflow` schema (keep `writerflow_private` unexposed).
3. Never use production keys in local development or test fixtures.

---

## Verification & Checks

```sh
pnpm check       # typecheck, eslint, unit tests, Cloudflare workerd runtime test, build + secret scan
pnpm cf:dry-run  # validate Cloudflare Worker bundle & static asset manifest
```

For full engineering docs, see [AGENTS.md](AGENTS.md), [docs/README.md](docs/README.md), and [docs/testing.md](docs/testing.md).

---

## Automated 60fps Demo Video (GitHub Actions)

Run **Actions → Render WriterFlow Demo Video → Run workflow** ([.github/workflows/render-demo.yml](.github/workflows/render-demo.yml)) to synthesize voice narration, capture two live collaborating browser sessions with Playwright, align captions with `faster-whisper`, and export a `1920×1080` 60fps MP4 artifact (`writerflow-demo-16x9`).

---

## Production Deployment & Rollback

Redeploy the single Cloudflare Worker (`writerflow`) with static assets and SQLite Durable Objects:

```sh
pnpm install --frozen-lockfile && pnpm build && pnpm exec wrangler deploy --dry-run && pnpm exec wrangler deploy
```

To update Worker secrets cleanly without printing credentials:

```sh
pnpm exec wrangler secret bulk --name writerflow < secrets.json
```

To roll back to a previous Worker version:

```sh
pnpm exec wrangler deployments list --name writerflow
pnpm exec wrangler rollback <VERSION_ID> --name writerflow
```
