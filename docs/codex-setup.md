# Codex setup

Inspected 2026-12-23: Codex CLI 0.179.0, Node 22.23.4, npm 10.9.9. Existing global MCP list was empty. GitHub connector tools are available in this conversation; no new GitHub credentials requested. Shell/network/browser packages can run locally. No browser MCP was exposed.

Project configuration is `.codex/config.toml`. It registers documentation endpoints only, with no credentials. Global config and permission settings were preserved. Trust the rebuild checkout in Codex and restart/reopen it to load project config and project skills. The current conversation does not dynamically acquire these MCP tools. Check `codex mcp list` from the trusted project after restart, then make a harmless documentation search before marking any server connected.

See [skills and MCP evidence](skills-and-mcp.md) for installation sources and exact verification status. Do not connect an unrestricted production Supabase project. Documentation-only access is configured; development database access needs a scoped project and read-only policy first.
