import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { graph, SHAPE_KINDS, type Graph, type ShapeKind } from "../shared/graph";
import { layoutGraph } from "../shared/layout";
import type { Bindings } from "./index";

const KNOWN_ICONS = new Set([
  "aws", "azure", "gcp", "cloudflare", "vercel", "supabase",
  "react", "nextjs", "vite", "tailwind",
  "nodejs", "fastapi", "springboot", "nginx",
  "python", "java", "javascript", "typescript", "go", "rust",
  "postgresql", "mongodb", "mysql", "redis", "sqlite", "qdrant", "elasticsearch", "kafka",
  "docker", "kubernetes", "githubactions", "terraform", "prometheus", "grafana",
  "openai", "groq", "pytorch", "huggingface", "langchain", "llm", "agent", "embeddings", "vectordb",
  "server", "database", "queue", "cache", "firewall", "loadbalancer", "gateway", "storage",
  "browser", "mobile", "pipeline", "monitoring"
]);

const ICON_ALIASES: Record<string, string> = {
  postgres: "postgresql",
  pg: "postgresql",
  mongo: "mongodb",
  k8s: "kubernetes",
  node: "nodejs",
  js: "javascript",
  ts: "typescript",
  next: "nextjs",
  hf: "huggingface",
  github: "githubactions",
  actions: "githubactions",
  elastic: "elasticsearch",
  spring: "springboot",
  ai: "llm",
  gpt: "openai",
  bot: "agent",
  robot: "agent",
  chatbot: "agent",
  embed: "embeddings",
  embedding: "embeddings",
  vector: "vectordb",
  vec: "vectordb",
  vectorstore: "vectordb",
  db: "database",
  sql: "postgresql",
  lb: "loadbalancer",
  waf: "firewall",
  shield: "firewall",
  auth: "firewall",
  lock: "firewall",
  web: "browser",
  client: "browser",
  user: "browser",
  app: "mobile",
  phone: "mobile",
  s3: "storage",
  blob: "storage",
  bucket: "storage",
  docs: "storage",
  knowledge: "storage",
  sqs: "queue",
  rabbitmq: "queue",
  pubsub: "queue",
  etl: "pipeline",
  logs: "monitoring",
  metrics: "prometheus",
  api: "gateway",
  search: "elasticsearch"
};

const SHAPE_SET = new Set<string>(SHAPE_KINDS);
const SHAPE_ALIASES: Record<string, ShapeKind> = {
  gateway: "api",
  router: "api",
  ingress: "api",
  proxy: "api",
  loadbalancer: "api",
  endpoint: "api",
  actor: "user",
  client: "user",
  person: "user",
  customer: "user",
  mobile: "user",
  browser: "user",
  db: "database",
  store: "database",
  storage: "database",
  warehouse: "database",
  vectordb: "database",
  vectorstore: "database",
  bucket: "database",
  broker: "queue",
  kafka: "queue",
  pubsub: "queue",
  stream: "queue",
  bus: "queue",
  worker: "service",
  server: "service",
  microservice: "service",
  function: "service",
  lambda: "service",
  auth: "lock",
  security: "lock",
  firewall: "lock",
  waf: "lock",
  guard: "lock",
  circle: "ellipse",
  oval: "ellipse",
  start: "ellipse",
  end: "ellipse",
  terminal: "ellipse",
  decision: "diamond",
  condition: "diamond",
  branch: "diamond",
  check: "diamond",
  switch: "diamond",
  box: "rounded",
  card: "rounded",
  component: "rounded",
  process: "rounded",
  step: "rounded",
  llm: "cloud",
  model: "cloud",
  ai: "cloud",
  external: "cloud",
  saas: "cloud",
  cdn: "cloud",
  container: "frame",
  boundary: "frame",
  zone: "frame"
};

const AI_SYSTEM_PROMPT = `You are a principal software architect converting user descriptions (even short, casual, or incomplete English) into clear, rich, well-structured diagrams.

Return ONLY valid JSON:
{
  "title": "Short diagram title",
  "direction": "LR" or "TB",
  "nodes": [
    {
      "id": "n1",
      "label": "Short Name",
      "shape": "rectangle" | "rounded" | "ellipse" | "diamond" | "service" | "database" | "cloud" | "api" | "queue" | "cache" | "user" | "lock",
      "brandIcon": "optional slug",
      "group": "optional boundary (2-4 logical layers max)"
    }
  ],
  "edges": [
    { "source": "n1", "target": "n2", "label": "action/protocol", "dashed": false }
  ]
}

Guidelines:
- Interpret brief or vague prompts thoughtfully: infer the full realistic end-to-end architecture or workflow cleanly (5 to 14 nodes is ideal, up to 24 max).
- Build real directed flows: show gateways, caches, auth checks, async queues, decision diamonds (e.g. "Valid?", "Cache Hit?"), error/fallback paths, and feedback/retry loops (mark async/feedback/retry arrows "dashed": true).
- Avoid trivial flat straight-line chains whenever branching, caching, persistence, or async processing naturally applies.
- Group components into 2-4 clean architecture layers ("Clients", "Edge / API", "Services", "Data / AI") when useful. Never create a distinct group per single node.
- Keep node labels <= 28 chars and edge labels <= 18 chars. Use TB for top-down flows/decision trees, LR for system architectures.
- Allowed brandIcon slugs: aws, azure, gcp, cloudflare, vercel, supabase, react, nextjs, vite, tailwind, nodejs, fastapi, springboot, python, java, javascript, typescript, go, rust, postgresql, mongodb, mysql, redis, sqlite, qdrant, elasticsearch, kafka, docker, kubernetes, nginx, githubactions, terraform, prometheus, grafana, openai, groq, pytorch, huggingface, langchain, server, database, queue, cache, firewall, loadbalancer, gateway, storage, browser, mobile, llm, agent, embeddings, vectordb, pipeline, monitoring.`;

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Unparseable JSON");
  }
}

function cleanId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
  return cleaned || fallback;
}

function normalizeShape(raw: unknown): ShapeKind {
  const key = String(raw ?? "").trim().toLowerCase().replace(/[^a-z]/g, "");
  if (SHAPE_SET.has(key) && key !== "frame" && key !== "freehand" && key !== "line" && key !== "image") {
    return key as ShapeKind;
  }
  if (SHAPE_ALIASES[key] && SHAPE_ALIASES[key] !== "frame") return SHAPE_ALIASES[key]!;
  return "rounded";
}

function normalizeIcon(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const slug = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!slug) return undefined;
  if (KNOWN_ICONS.has(slug)) return slug;
  const alias = ICON_ALIASES[slug];
  return alias && KNOWN_ICONS.has(alias) ? alias : undefined;
}

export function normalizeAiGraph(rawInput: unknown): Graph {
  if (!rawInput || typeof rawInput !== "object") throw new Error("Missing object");
  const obj = rawInput as Record<string, unknown>;
  const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
  const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
  if (rawNodes.length < 2) throw new Error("Too few nodes");

  const aliasToId = new Map<string, string>();
  const usedIds = new Set<string>();
  const nodes: Graph["nodes"] = [];

  rawNodes.slice(0, 24).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const item = entry as Record<string, unknown>;
    const rawId = String(item.id ?? item.name ?? `n${index + 1}`);
    const label = String(item.label ?? item.name ?? item.title ?? rawId).trim().slice(0, 120) || `Node ${index + 1}`;
    let id = cleanId(rawId, `n${index + 1}`);
    if (usedIds.has(id)) id = `${id}_${index + 1}`.slice(0, 64);
    usedIds.add(id);

    aliasToId.set(rawId, id);
    aliasToId.set(rawId.toLowerCase(), id);
    aliasToId.set(label, id);
    aliasToId.set(label.toLowerCase(), id);

    const group =
      typeof item.group === "string" && item.group.trim() && item.group.trim().length <= 48
        ? item.group.trim()
        : undefined;
    const brandIcon = normalizeIcon(item.brandIcon ?? item.icon);
    const shape = normalizeShape(item.shape ?? item.type);

    nodes.push({
      id,
      label,
      shape,
      ...(brandIcon ? { brandIcon } : {}),
      ...(group ? { group } : {})
    });
  });

  if (nodes.length < 2) throw new Error("Too few valid nodes");

  const resolveRef = (value: unknown): string | undefined => {
    if (typeof value !== "string" && typeof value !== "number") return undefined;
    const s = String(value).trim();
    return aliasToId.get(s) ?? aliasToId.get(s.toLowerCase()) ?? (usedIds.has(cleanId(s, "")) ? cleanId(s, "") : undefined);
  };

  const edges: Graph["edges"] = [];
  for (const entry of rawEdges.slice(0, 48)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const source = resolveRef(item.source ?? item.from);
    const target = resolveRef(item.target ?? item.to);
    if (!source || !target) continue;
    const label =
      typeof item.label === "string" && item.label.trim()
        ? item.label.trim().slice(0, 120)
        : undefined;
    const route =
      item.route === "straight" || item.route === "orthogonal" || item.route === "free"
        ? item.route
        : undefined;
    edges.push({
      source,
      target,
      ...(label ? { label } : {}),
      ...(item.dashed === true ? { dashed: true } : {}),
      ...(route ? { route } : {})
    });
  }

  // Ensure disconnected nodes still show a clear baseline flow if the model omitted all edges
  if (edges.length === 0 && nodes.length >= 2) {
    for (let i = 0; i < nodes.length - 1; i++) {
      edges.push({ source: nodes[i]!.id, target: nodes[i + 1]!.id });
    }
  }

  const rawDir = String(obj.direction ?? "").trim().toUpperCase();
  const direction: "LR" | "TB" =
    rawDir === "TB" || rawDir === "TD" || rawDir === "VERTICAL" ? "TB" : "LR";
  const title =
    typeof obj.title === "string" && obj.title.trim() ? obj.title.trim().slice(0, 120) : undefined;

  return graph.parse({
    ...(title ? { title } : {}),
    direction,
    nodes,
    edges
  });
}

async function callGroq(env: Bindings, prompt: string, withReasoningEffort: boolean) {
  const isReasoningModel = /gpt-oss|o1|o3|r1|qwen/i.test(env.GROQ_MODEL ?? "");
  const body: Record<string, unknown> = {
    model: env.GROQ_MODEL,
    response_format: { type: "json_object" },
    max_completion_tokens: 4096,
    temperature: 0.2,
    messages: [
      { role: "system", content: AI_SYSTEM_PROMPT },
      { role: "user", content: prompt }
    ]
  };
  if (withReasoningEffort && isReasoningModel) {
    body.reasoning_effort = "low";
  }
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000)
  }).catch(() => null);
}

export async function generateDiagram(env: Bindings, input: unknown) {
  const { prompt } = z.object({ prompt: z.string().trim().min(2).max(2000) }).parse(input);
  if (!env.GROQ_API_KEY || !env.GROQ_MODEL)
    throw new HTTPException(503, { message: "Diagram generation is not configured." });

  let response = await callGroq(env, prompt, true);
  if (response?.status === 400) {
    response = await callGroq(env, prompt, false);
  }
  if (response?.status === 429)
    throw new HTTPException(429, { message: "Diagram generation is busy. Try again shortly." });
  if (!response?.ok)
    throw new HTTPException(502, { message: "Diagram generation is temporarily unavailable." });
  try {
    const result = await response.json<{ choices?: { message?: { content?: string } }[] }>();
    const content = result.choices?.[0]?.message?.content;
    if (!content) throw Error("Empty completion");
    const parsed = normalizeAiGraph(extractJsonObject(content));
    return layoutGraph(parsed, { force: true, createFrames: true });
  } catch {
    throw new HTTPException(502, {
      message: "Could not build a valid diagram from that prompt. Please try rephrasing."
    });
  }
}
