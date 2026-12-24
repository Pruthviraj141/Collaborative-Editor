# AI diagrams

Worker verifies editor membership, enforces input/usage limits, calls Groq using native fetch, then validates structured graph output. No LangChain/vector store/agents. Set GROQ_MODEL at runtime; model must support selected response_format. Official structured-output docs distinguish json_schema strict support on selected models from json_object syntax-only guarantees; do not assume legacy llama model supports strict schema.

Contract: prompt bounded initially at 2,000 characters; graph initially <=100 nodes/150 edges, text <=500 chars/entity, finite coordinates/dimensions, unique IDs, valid endpoints, safe URLs and no HTML. Server assigns IDs/layout where needed. Use Zod shape checks plus geometry/reference checks. Retry one recoverable schema failure within overall deadline; respect rate-limit Retry-After and cap output tokens. Return typed errors for unavailable, timeout, rate limited, invalid output and permission denied. Never return a template as fabricated generation success.

Show preview and Apply; applying validated graph uses one Yjs transaction. Cancel aborts request and leaves document untouched. Prompt injection must not grant capabilities; output is data only. Do not log private document contents/prompts by default. See [research](research.md).
