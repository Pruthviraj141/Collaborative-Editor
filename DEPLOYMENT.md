# Deployment preparation

WriterFlow 2.0 targets Cloudflare Workers and SQLite-backed Durable Objects with Supabase and LiveKit Cloud. Phase 0 performs local validation only.

Read [deployment](docs/deployment.md) and the [Phase 2 plan](docs/phase-2-plan.md). The original EC2/Docker/Nginx configuration is recoverable at commit `d7e15b1c9c676b2ccfba0824b86d6e2f7b61b106`; its automatic deployment workflow is removed from the rebuild branch.

Do not deploy the Phase 0 prototypes as a complete authenticated application.
