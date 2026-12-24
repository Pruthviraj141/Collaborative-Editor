# Source boundaries

`src/app` owns routing and shell; `src/features` owns auth/dashboard/editor/diagrams/collaboration/voice/sharing/ai/export when implemented; `src/components/ui` holds selected accessible primitives. Avoid empty placeholder trees. `worker/index.ts` routes Hono requests and exports DO classes; `worker/services` contains runtime-safe authorization/token/provider adapters. `shared` contains validated contracts and pure helpers without DOM or Node dependencies. `supabase` retains legacy history and contains isolated v2 development migration preparation. `tests` holds focused runtime/browser integration cases. `scripts` contains reproducible local checks.

Import direction: browser -> shared; Worker -> shared. Browser must never import Worker modules. UI state (panels, viewport, selection) stays local; collaborative data is Yjs; auth authority is Supabase. Keep one network client per purpose and no generic repository layer. See [architecture](architecture.md).
