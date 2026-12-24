# Security boundaries

Verify Supabase user JWT server-side and enforce explicit document role before every read, write, AI, asset, voice and collaboration action. Document ID is routing only. RLS is defense in depth; secret/service clients require the same policy checks. Private Storage keys and signed URLs must be document-authorized and short-lived.

Validate origin on WebSocket upgrades; do not put persistent user tokens in URL query/logs. Room credentials are short-lived and scoped. Bound messages, graph counts, file sizes, prompts and room connection counts. Parse untrusted JSON with Zod and semantic reference checks. Prohibit arbitrary raw HTML/SVG scripts and unsafe links. Redact secrets/content from logs; disable test authentication and diagnostics in production.

Role revocation invalidates active room access and future voice tokens; explicitly remove live voice users where required. Browser offline caches are scoped to user/content epoch with explicit sign-out behavior. Owner restore/archive/delete closes mutation paths. Invite tokens are single-use, hashed at rest, expiry-bound and accepted only by intended account. See [permissions](permissions.md).
