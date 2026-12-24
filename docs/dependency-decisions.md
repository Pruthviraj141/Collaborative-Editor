# Dependency decisions

Selected exact versions below come from package.json generated during Phase 0; pnpm-lock.yaml is installation authority. Recheck final test report for compatibility evidence and unresolved warnings. These are mutually selected versions, not a claim that every package is newest.

| Dependency | Version | Execution / purpose |
|---|---|---|
| `@hocuspocus/provider` | 4.11.0 | Browser/Worker shared: browser collaboration client |
| `@hocuspocus/server` | 4.11.0 | Worker: feature runtime dependency |
| `@supabase/supabase-js` | 2.121.0 | Browser/Worker shared: Auth/metadata/Storage |
| `@tiptap/extension-collaboration` | 3.35.3 | Browser: feature runtime dependency |
| `@tiptap/extension-collaboration-caret` | 3.35.3 | Browser: feature runtime dependency |
| `@tiptap/react` | 3.35.3 | Browser: feature runtime dependency |
| `@tiptap/starter-kit` | 3.35.3 | Browser: feature runtime dependency |
| `@xyflow/react` | 12.10.1 | Browser: feature runtime dependency |
| `clsx` | 2.1.1 | Browser: feature runtime dependency |
| `hono` | 5.0.5 | Worker: feature runtime dependency |
| `livekit-client` | 2.26.3 | Browser: feature runtime dependency |
| `livekit-server-sdk` | 2.21.0 | Worker: feature runtime dependency |
| `lucide-react` | 1.96.0 | Browser: feature runtime dependency |
| `react` | 19.3.1 | Browser: feature runtime dependency |
| `react-dom` | 19.3.1 | Browser: feature runtime dependency |
| `tailwind-merge` | 3.7.3 | Browser: feature runtime dependency |
| `y-indexeddb` | 9.0.12 | Browser: feature runtime dependency |
| `y-protocols` | 1.0.7 | Browser/Worker shared: awareness/sync protocols |
| `yjs` | 13.6.30 | Browser/Worker shared: authoritative shared types |
| `zod` | 4.6.7 | Browser/Worker shared: validated contracts |

Development-only pinned versions: `@cloudflare/vite-plugin@1.72.3`, `@cloudflare/vitest-plugin@1.13.2`, `@eslint/js@10.0.1`, `@playwright/test@1.66.1`, `@tailwindcss/vite@4.3.5`, `@types/node@26.6.12`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`, `@vitejs/plugin-react@5.2.0`, `eslint@10.17.0`, `prettier@3.10.3`, `tailwindcss@4.3.5`, `typescript@5.9.3`, `typescript-eslint@8.77.0`, `vite@7.3.8`, `vitest@4.1.0`, `wrangler@4.177.0`.

Node >=22.12 <23 and pnpm 10.32.1 are the reproducible environment selected for this session. Do not import Node tooling into Worker runtime. Hocuspocus provider/server and Tiptap extensions must remain aligned. One Yjs 13.6.30 runtime is required; inspect `pnpm why yjs` after upgrades. Workers nodejs_compat must be justified by actual imports. Groq uses native fetch; no SDK needed. Zustand/router and broad shadcn component libraries are deferred until justified by implemented routes/UI. See [research](research.md) for primary URLs and rationale; [testing](testing.md) for runtime gates.

Compatibility adjustment: official docs advertise plugin v2, but the implemented foundation selects plugin 1.72.3 with Vite 7.3.8. The local runtime/build evidence determines acceptance; do not upgrade to v2 without checking its current Vite peer requirement. `nodejs_compat` is enabled for Hocuspocus Node utility imports inside workerd, not for Node server.listen. Remove it only after replacing those imports and rerunning real-provider tests.

Specific version choices discovered during implementation:

- TypeScript npm latest was 7.1.2, while typescript-eslint 8.77.0 declares TypeScript `>=4.8.4 <6.1.0`. Version 5.9.3 avoids a forced incompatible parser/compiler combination. Reassess together on upgrade.
- React Flow 13.1 removed the `applyNodeChanges` export used by the current reference-style adapter, producing an actual typecheck failure. Version 12.10.1 is the verified compatible implementation API. This is a scoped major-version migration choice, not proof v13 cannot support WriterFlow.
- Cloudflare Vite plugin 2.2.3 refused the Wrangler JSON configuration during an actual build and requests the newer `cloudflare.config.ts`/`cf` tooling migration. Version 1.72.3 supports the approved Wrangler configuration and selected Vite version. Upgrading is a coordinated tooling change, not a one-package bump.

These discoveries were reported by the foundation implementation task. The executable lockfile and final report record what was installed/tested; official documentation can describe a newer major than the selected compatible foundation.
