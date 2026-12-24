# Skills and MCP evidence

Research date: 2026-12-23. Used the installed OpenAI `skill-installer` instructions and its `install-skill-from-github.py --dest .agents/skills` mechanism. Reviewed downloaded skill instructions before installation; no downloaded setup scripts executed. References remain part of skill folders. New skills load on a subsequent turn or reopened Codex session.

| Source | Commit | Project installation |
|---|---|---|
| cloudflare/skills | 632f781b4a1f889050af7dbf70e83375135ba1ad | workers-best-practices, durable-objects, wrangler, workers-development |
| supabase/agent-skills | c9be0e931b7930f7d02126d04774d904c381e7d7 | supabase-postgres-best-practices |
| openai/skills | 49f948faa9258a0c61caceaf225e179651397431 | playwright |

Cloudflare `web-perf` and Supabase `supabase` paths exist; not installed because the focused runtime/database skills cover the preparation. Existing architecture, accessibility and skill-installer instructions were inspected; customized user-level skills were preserved. No extra framework of custom skills was needed. Cloudflare license is Apache-2.0 and Supabase license MIT; notices are preserved in `.agents/skills/`. Playwright skill has its supplied license in its directory. No third-party assets were imported.

| Integration | Configured | Connected / verified in this session |
|---|---|---|
| GitHub connector | Existing tools available | Source checkout used for reference inspection; no pushes |
| Cloudflare documentation | `.codex/config.toml` | Direct harmless tools/list attempt returned HTTP 403; BLOCKED, not verified |
| LiveKit documentation | `.codex/config.toml` | See MCP result below; Codex attachment requires restart |
| Supabase project MCP | Project `.codex/config.toml` plus global Codex registration; project `ppfponykzvitdjifjasi` | CLI 0.179.0 reports enabled and OAuth authenticated. Current chat tool attachment still requires session refresh/reopen |
| Browser | No browser MCP exposed | Project Playwright used where test evidence records execution |

Sources: https://developers.openai.com/codex/config-reference/ ; https://developers.cloudflare.com/agents/model-context-protocol/mcp-servers-for-cloudflare/ ; https://docs.livekit.io/reference/developer-tools/docs-mcp/ ; https://supabase.com/docs/guides/ai-tools/mcp . Cloudflare currently recommends its unified API MCP for account access, but that broader authority was not configured in Phase 0.

LiveKit MCP verification: POST tools/list at the trailing-slash endpoint returned HTTP 200, then tools/call get_docs_overview(section=/transport) returned HTTP 200 with WebRTC transport documentation. This verifies remote documentation lookup via the MCP protocol; it does not mean this already-running Codex conversation has attached the server. Cloudflare docs returned 403 and Supabase docs 401; neither is marked verified.

### Supabase MCP setup (2026-12-24)

The project-scoped `.codex/config.toml` contains the exact Supabase MCP endpoint requested by the project owner. The project was not registered in the active CLI initially. We then registered the exact endpoint globally with `codex mcp add` and completed its OAuth flow. `codex mcp list` reports enabled and authenticated. This tool session has not exposed the new server yet; restart/reopen Codex and perform a harmless docs lookup to verify actual MCP tool calls. OAuth consent includes broad database and project capabilities; `skip_elicitations` does not limit those OAuth scopes.

The supplied MCP project ref (`ppfponykzvitdjifjasi`) does not match the hosted API URL configured in WriterFlow's app environment (`rtkqjxbaocypbxzllinh`). Treat these as different projects until confirmed in the Supabase dashboard. Do not run SQL, migrations, or app authorization tests against the MCP-selected project unless it is confirmed to be the intended isolated development project. The MCP URL's `skip_elicitations` parameter does not itself grant or restrict database permissions.
