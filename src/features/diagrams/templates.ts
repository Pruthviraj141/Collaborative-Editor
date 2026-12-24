import type { Graph } from "../../../shared/graph";
import { layoutGraph } from "../../../shared/layout";
import { styleGeneratedGraph } from "./generatedStyle";

export type TemplateCategory =
  | "Software Architecture"
  | "Cloud & DevOps"
  | "AI & Data Engineering"
  | "Backend & Distributed Systems"
  | "General Diagrams";

export type DiagramTemplate = {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  graph: Graph;
};

export const TEMPLATE_CATEGORIES: readonly TemplateCategory[] = [
  "Software Architecture",
  "Cloud & DevOps",
  "AI & Data Engineering",
  "Backend & Distributed Systems",
  "General Diagrams"
];

function define(
  id: string,
  name: string,
  category: TemplateCategory,
  description: string,
  graph: Graph
): DiagramTemplate {
  return { id, name, category, description, graph };
}

export const DIAGRAM_TEMPLATES: readonly DiagramTemplate[] = [
  // ── SOFTWARE ARCHITECTURE (7) ──────────────────────────────────
  define(
    "client-server",
    "Client-Server",
    "Software Architecture",
    "Browser and mobile clients talking to an API server and database.",
    {
      direction: "LR",
      title: "Client-Server Architecture",
      nodes: [
        { id: "web", label: "Web Client", shape: "user", brandIcon: "browser", group: "Clients" },
        { id: "mob", label: "Mobile App", shape: "user", brandIcon: "mobile", group: "Clients" },
        { id: "api", label: "API Server", shape: "service", brandIcon: "nodejs", group: "Backend" },
        { id: "db", label: "PostgreSQL", shape: "database", brandIcon: "postgresql", group: "Data" }
      ],
      edges: [
        { source: "web", target: "api", label: "HTTPS" },
        { source: "mob", target: "api", label: "REST" },
        { source: "api", target: "db", label: "SQL" }
      ]
    }
  ),
  define(
    "three-tier",
    "Three-Tier Web App",
    "Software Architecture",
    "Presentation, application logic, and replicated data layers.",
    {
      direction: "LR",
      title: "Three-Tier Architecture",
      nodes: [
        { id: "ui", label: "React SPA", shape: "rounded", brandIcon: "react", group: "Presentation" },
        { id: "gw", label: "Load Balancer", shape: "api", brandIcon: "loadbalancer", group: "Application" },
        { id: "app1", label: "App Node 1", shape: "service", brandIcon: "nodejs", group: "Application" },
        { id: "app2", label: "App Node 2", shape: "service", brandIcon: "nodejs", group: "Application" },
        { id: "cache", label: "Redis Cache", shape: "cache", brandIcon: "redis", group: "Data Layer" },
        { id: "db", label: "Primary DB", shape: "database", brandIcon: "postgresql", group: "Data Layer" }
      ],
      edges: [
        { source: "ui", target: "gw", label: "HTTPS" },
        { source: "gw", target: "app1", label: "HTTP" },
        { source: "gw", target: "app2", label: "HTTP" },
        { source: "app1", target: "cache", label: "Read" },
        { source: "app2", target: "cache", label: "Read" },
        { source: "app1", target: "db", label: "Write" },
        { source: "app2", target: "db", label: "Write" }
      ]
    }
  ),
  define(
    "modular-monolith",
    "Modular Monolith",
    "Software Architecture",
    "Single deployable service organized into isolated domain modules.",
    {
      direction: "LR",
      title: "Modular Monolith",
      nodes: [
        { id: "client", label: "Web Client", shape: "user", brandIcon: "browser" },
        { id: "api", label: "HTTP Router", shape: "api", brandIcon: "gateway", group: "Monolith App" },
        { id: "auth", label: "Auth Module", shape: "lock", brandIcon: "firewall", group: "Monolith App" },
        { id: "billing", label: "Billing Module", shape: "service", group: "Monolith App" },
        { id: "docs", label: "Core Module", shape: "service", group: "Monolith App" },
        { id: "db", label: "Shared Postgres", shape: "database", brandIcon: "postgresql" }
      ],
      edges: [
        { source: "client", target: "api", label: "HTTPS" },
        { source: "api", target: "auth", label: "Verify" },
        { source: "api", target: "billing" },
        { source: "api", target: "docs" },
        { source: "auth", target: "db" },
        { source: "billing", target: "db" },
        { source: "docs", target: "db" }
      ]
    }
  ),
  define(
    "microservices",
    "Microservices",
    "Software Architecture",
    "API gateway routing to autonomous domain services and event bus.",
    {
      direction: "LR",
      title: "Microservices Architecture",
      nodes: [
        { id: "client", label: "Client App", shape: "user", brandIcon: "browser" },
        { id: "gw", label: "API Gateway", shape: "api", brandIcon: "gateway", group: "Edge" },
        { id: "users", label: "User Service", shape: "service", brandIcon: "go", group: "Services" },
        { id: "orders", label: "Order Service", shape: "service", brandIcon: "nodejs", group: "Services" },
        { id: "notify", label: "Notifier", shape: "service", brandIcon: "python", group: "Services" },
        { id: "bus", label: "Event Bus", shape: "queue", brandIcon: "kafka" },
        { id: "udb", label: "Users DB", shape: "database", brandIcon: "postgresql", group: "Data" },
        { id: "odb", label: "Orders DB", shape: "database", brandIcon: "mongodb", group: "Data" }
      ],
      edges: [
        { source: "client", target: "gw", label: "HTTPS" },
        { source: "gw", target: "users", label: "gRPC" },
        { source: "gw", target: "orders", label: "REST" },
        { source: "users", target: "udb" },
        { source: "orders", target: "odb" },
        { source: "orders", target: "bus", label: "Publish", dashed: true },
        { source: "bus", target: "notify", label: "Consume", dashed: true }
      ]
    }
  ),
  define(
    "event-driven",
    "Event-Driven Architecture",
    "Software Architecture",
    "Producers publishing domain events through a broker to async consumers.",
    {
      direction: "LR",
      title: "Event-Driven System",
      nodes: [
        { id: "api", label: "Order API", shape: "api", brandIcon: "fastapi", group: "Producers" },
        { id: "cron", label: "Scheduler", shape: "service", group: "Producers" },
        { id: "broker", label: "Kafka Broker", shape: "queue", brandIcon: "kafka" },
        { id: "email", label: "Email Worker", shape: "service", group: "Consumers" },
        { id: "search", label: "Search Indexer", shape: "service", brandIcon: "elasticsearch", group: "Consumers" },
        { id: "analytics", label: "Analytics Sink", shape: "database", group: "Consumers" }
      ],
      edges: [
        { source: "api", target: "broker", label: "order.created" },
        { source: "cron", target: "broker", label: "job.tick" },
        { source: "broker", target: "email", label: "Sub", dashed: true },
        { source: "broker", target: "search", label: "Sub", dashed: true },
        { source: "broker", target: "analytics", label: "Stream", dashed: true }
      ]
    }
  ),
  define(
    "c4-container",
    "C4 Container View",
    "Software Architecture",
    "High-level system boundaries showing web app, API, worker, and external SaaS.",
    {
      direction: "LR",
      title: "C4 Container Diagram",
      nodes: [
        { id: "person", label: "Customer", shape: "user" },
        { id: "web", label: "Web App\n[React]", shape: "rounded", brandIcon: "react", group: "Platform Boundary" },
        { id: "api", label: "API Server\n[TypeScript]", shape: "service", brandIcon: "typescript", group: "Platform Boundary" },
        { id: "db", label: "Database\n[Postgres]", shape: "database", brandIcon: "postgresql", group: "Platform Boundary" },
        { id: "mail", label: "Email SaaS\n[External]", shape: "cloud" },
        { id: "pay", label: "Payments\n[External]", shape: "cloud" }
      ],
      edges: [
        { source: "person", target: "web", label: "Uses" },
        { source: "web", target: "api", label: "JSON/HTTPS" },
        { source: "api", target: "db", label: "SQL" },
        { source: "api", target: "mail", label: "SMTP", dashed: true },
        { source: "api", target: "pay", label: "Webhook", dashed: true }
      ]
    }
  ),
  define(
    "api-gateway",
    "API Gateway Pattern",
    "Software Architecture",
    "Edge gateway with auth, rate limiting, and routing to internal services.",
    {
      direction: "LR",
      title: "API Gateway",
      nodes: [
        { id: "ext", label: "External Clients", shape: "user", brandIcon: "browser" },
        { id: "waf", label: "WAF / Shield", shape: "lock", brandIcon: "firewall", group: "Edge" },
        { id: "gw", label: "API Gateway", shape: "api", brandIcon: "gateway", group: "Edge" },
        { id: "rl", label: "Rate Limit", shape: "cache", brandIcon: "redis", group: "Edge" },
        { id: "s1", label: "Catalog API", shape: "service", group: "Internal" },
        { id: "s2", label: "Checkout API", shape: "service", group: "Internal" }
      ],
      edges: [
        { source: "ext", target: "waf", label: "TLS" },
        { source: "waf", target: "gw" },
        { source: "gw", target: "rl", label: "Check" },
        { source: "gw", target: "s1", label: "/catalog" },
        { source: "gw", target: "s2", label: "/checkout" }
      ]
    }
  ),

  // ── CLOUD & DEVOPS (9) ─────────────────────────────────────────
  define(
    "aws-webapp",
    "AWS Web Architecture",
    "Cloud & DevOps",
    "CloudFront, ALB, ECS services, RDS Postgres, and S3 object storage.",
    {
      direction: "LR",
      title: "AWS Web Stack",
      nodes: [
        { id: "user", label: "End Users", shape: "user", brandIcon: "browser" },
        { id: "cf", label: "CloudFront CDN", shape: "cloud", brandIcon: "aws", group: "Edge" },
        { id: "alb", label: "App Load Balancer", shape: "api", brandIcon: "loadbalancer", group: "VPC Public" },
        { id: "ecs", label: "ECS Services", shape: "service", brandIcon: "docker", group: "VPC Private" },
        { id: "rds", label: "RDS Postgres", shape: "database", brandIcon: "postgresql", group: "VPC Private" },
        { id: "s3", label: "S3 Storage", shape: "database", brandIcon: "storage", group: "Storage" }
      ],
      edges: [
        { source: "user", target: "cf", label: "HTTPS" },
        { source: "cf", target: "s3", label: "Static", dashed: true },
        { source: "cf", target: "alb", label: "API" },
        { source: "alb", target: "ecs" },
        { source: "ecs", target: "rds", label: "SQL" },
        { source: "ecs", target: "s3", label: "Uploads", dashed: true }
      ]
    }
  ),
  define(
    "azure-arch",
    "Azure App Architecture",
    "Cloud & DevOps",
    "Front Door, App Service, Azure SQL, Redis, and Blob Storage.",
    {
      direction: "LR",
      title: "Azure Cloud Stack",
      nodes: [
        { id: "user", label: "Users", shape: "user", brandIcon: "browser" },
        { id: "fd", label: "Azure Front Door", shape: "cloud", brandIcon: "azure", group: "Edge" },
        { id: "app", label: "App Service", shape: "service", brandIcon: "azure", group: "Compute" },
        { id: "fn", label: "Azure Functions", shape: "service", group: "Compute" },
        { id: "sql", label: "Azure SQL", shape: "database", brandIcon: "database", group: "Data" },
        { id: "redis", label: "Azure Cache", shape: "cache", brandIcon: "redis", group: "Data" }
      ],
      edges: [
        { source: "user", target: "fd", label: "HTTPS" },
        { source: "fd", target: "app" },
        { source: "app", target: "redis", label: "Cache" },
        { source: "app", target: "sql", label: "SQL" },
        { source: "app", target: "fn", label: "Async", dashed: true }
      ]
    }
  ),
  define(
    "gcp-arch",
    "Google Cloud Stack",
    "Cloud & DevOps",
    "Cloud Armor, Cloud Run microservices, Cloud SQL, and Pub/Sub.",
    {
      direction: "LR",
      title: "GCP Architecture",
      nodes: [
        { id: "user", label: "Clients", shape: "user", brandIcon: "browser" },
        { id: "lb", label: "Cloud Load Bal.", shape: "api", brandIcon: "gcp", group: "Edge" },
        { id: "run", label: "Cloud Run API", shape: "service", brandIcon: "gcp", group: "Serverless" },
        { id: "ps", label: "Pub/Sub", shape: "queue", brandIcon: "queue", group: "Messaging" },
        { id: "worker", label: "Worker Job", shape: "service", brandIcon: "python", group: "Serverless" },
        { id: "sql", label: "Cloud SQL", shape: "database", brandIcon: "postgresql", group: "Data" }
      ],
      edges: [
        { source: "user", target: "lb", label: "HTTPS" },
        { source: "lb", target: "run" },
        { source: "run", target: "sql", label: "SQL" },
        { source: "run", target: "ps", label: "Publish", dashed: true },
        { source: "ps", target: "worker", label: "Push", dashed: true }
      ]
    }
  ),
  define(
    "cloudflare-workers",
    "Cloudflare Workers Stack",
    "Cloud & DevOps",
    "Edge Worker with Hono API, Durable Objects SQLite, R2, and Supabase.",
    {
      direction: "LR",
      title: "Cloudflare Workers Architecture",
      nodes: [
        { id: "browser", label: "Browser", shape: "user", brandIcon: "browser" },
        { id: "worker", label: "Hono Worker", shape: "api", brandIcon: "cloudflare", group: "Cloudflare Edge" },
        { id: "do", label: "Durable Object\n(SQLite)", shape: "database", brandIcon: "sqlite", group: "Cloudflare Edge" },
        { id: "r2", label: "R2 Assets", shape: "database", brandIcon: "storage", group: "Cloudflare Edge" },
        { id: "supa", label: "Supabase Auth\n& Postgres", shape: "database", brandIcon: "supabase", group: "External" },
        { id: "groq", label: "Groq API", shape: "cloud", brandIcon: "groq", group: "External" }
      ],
      edges: [
        { source: "browser", target: "worker", label: "HTTPS / WS" },
        { source: "worker", target: "do", label: "Sync State" },
        { source: "worker", target: "r2", label: "Objects", dashed: true },
        { source: "worker", target: "supa", label: "Auth/Meta" },
        { source: "worker", target: "groq", label: "AI", dashed: true }
      ]
    }
  ),
  define(
    "kubernetes",
    "Kubernetes Cluster",
    "Cloud & DevOps",
    "Ingress controller routing to replicated pods, ConfigMap, and StatefulSet.",
    {
      direction: "LR",
      title: "Kubernetes Cluster",
      nodes: [
        { id: "ext", label: "Traffic", shape: "user", brandIcon: "browser" },
        { id: "ing", label: "Nginx Ingress", shape: "api", brandIcon: "nginx", group: "K8s Cluster" },
        { id: "svc", label: "API Service", shape: "service", brandIcon: "kubernetes", group: "K8s Cluster" },
        { id: "p1", label: "Pod A", shape: "rounded", brandIcon: "docker", group: "Deployment" },
        { id: "p2", label: "Pod B", shape: "rounded", brandIcon: "docker", group: "Deployment" },
        { id: "db", label: "Postgres STS", shape: "database", brandIcon: "postgresql", group: "Storage" },
        { id: "prom", label: "Prometheus", shape: "service", brandIcon: "prometheus", group: "Monitoring" }
      ],
      edges: [
        { source: "ext", target: "ing", label: "HTTPS" },
        { source: "ing", target: "svc" },
        { source: "svc", target: "p1" },
        { source: "svc", target: "p2" },
        { source: "p1", target: "db" },
        { source: "p2", target: "db" },
        { source: "prom", target: "p1", label: "Scrape", dashed: true }
      ]
    }
  ),
  define(
    "docker-compose",
    "Docker Local Stack",
    "Cloud & DevOps",
    "Reverse proxy, app container, Redis, and Postgres wired over a bridge network.",
    {
      direction: "LR",
      title: "Docker Compose Stack",
      nodes: [
        { id: "proxy", label: "Nginx Proxy", shape: "api", brandIcon: "nginx", group: "Bridge Network" },
        { id: "web", label: "Frontend", shape: "rounded", brandIcon: "react", group: "Bridge Network" },
        { id: "api", label: "Backend API", shape: "service", brandIcon: "docker", group: "Bridge Network" },
        { id: "redis", label: "Redis", shape: "cache", brandIcon: "redis", group: "Bridge Network" },
        { id: "pg", label: "Postgres Volume", shape: "database", brandIcon: "postgresql", group: "Bridge Network" }
      ],
      edges: [
        { source: "proxy", target: "web", label: "/" },
        { source: "proxy", target: "api", label: "/api" },
        { source: "api", target: "redis", label: "6379" },
        { source: "api", target: "pg", label: "5432" }
      ]
    }
  ),
  define(
    "cicd",
    "CI/CD Pipeline",
    "Cloud & DevOps",
    "Automated build, test, security check, and staging/production rollout.",
    {
      direction: "LR",
      title: "CI/CD Workflow",
      nodes: [
        { id: "git", label: "Git Push / PR", shape: "rounded", brandIcon: "githubactions" },
        { id: "build", label: "Build & Lint", shape: "service", brandIcon: "vite", group: "CI Checks" },
        { id: "test", label: "Unit & E2E Tests", shape: "service", group: "CI Checks" },
        { id: "gate", label: "All green?", shape: "diamond" },
        { id: "stage", label: "Staging Deploy", shape: "cloud", brandIcon: "vercel" },
        { id: "prod", label: "Production", shape: "cloud", brandIcon: "cloudflare" }
      ],
      edges: [
        { source: "git", target: "build", label: "Trigger" },
        { source: "build", target: "test" },
        { source: "test", target: "gate" },
        { source: "gate", target: "stage", label: "Yes" },
        { source: "stage", target: "prod", label: "Approve" },
        { source: "gate", target: "git", label: "Fix PR", dashed: true }
      ]
    }
  ),
  define(
    "load-balancing",
    "Load Balancing",
    "Cloud & DevOps",
    "Global DNS into L7 load balancer distributing traffic across healthy nodes.",
    {
      direction: "LR",
      title: "Load Balancing",
      nodes: [
        { id: "users", label: "Users", shape: "user", brandIcon: "browser" },
        { id: "dns", label: "Anycast DNS", shape: "cloud", brandIcon: "cloudflare" },
        { id: "lb", label: "Load Balancer", shape: "api", brandIcon: "loadbalancer" },
        { id: "n1", label: "Server 1", shape: "service", brandIcon: "server", group: "Pool" },
        { id: "n2", label: "Server 2", shape: "service", brandIcon: "server", group: "Pool" },
        { id: "n3", label: "Server 3", shape: "service", brandIcon: "server", group: "Pool" }
      ],
      edges: [
        { source: "users", target: "dns" },
        { source: "dns", target: "lb" },
        { source: "lb", target: "n1", label: "Health OK" },
        { source: "lb", target: "n2", label: "Health OK" },
        { source: "lb", target: "n3", label: "Health OK" }
      ]
    }
  ),
  define(
    "cdn-caching",
    "CDN & Caching Layers",
    "Cloud & DevOps",
    "Browser cache, edge CDN, Redis origin cache, and database fallback.",
    {
      direction: "LR",
      title: "Multi-Tier Caching",
      nodes: [
        { id: "client", label: "Browser Cache", shape: "user", brandIcon: "browser" },
        { id: "cdn", label: "Edge CDN", shape: "cloud", brandIcon: "cloudflare" },
        { id: "hit", label: "CDN Hit?", shape: "diamond" },
        { id: "api", label: "Origin API", shape: "service", brandIcon: "nodejs" },
        { id: "redis", label: "Redis Cache", shape: "cache", brandIcon: "redis" },
        { id: "db", label: "Database", shape: "database", brandIcon: "postgresql" }
      ],
      edges: [
        { source: "client", target: "cdn", label: "GET" },
        { source: "cdn", target: "hit" },
        { source: "hit", target: "client", label: "Hit", dashed: true },
        { source: "hit", target: "api", label: "Miss" },
        { source: "api", target: "redis", label: "Lookup" },
        { source: "redis", target: "db", label: "Miss" }
      ]
    }
  ),

  // ── AI & DATA ENGINEERING (11) ─────────────────────────────────
  define(
    "basic-rag",
    "Basic RAG",
    "AI & Data Engineering",
    "Document embedding ingestion plus query retrieval into an LLM.",
    {
      direction: "LR",
      title: "Basic RAG Pipeline",
      nodes: [
        { id: "docs", label: "Documents", shape: "rounded", group: "Ingestion" },
        { id: "embed", label: "Embeddings", shape: "service", brandIcon: "embeddings", group: "Ingestion" },
        { id: "vdb", label: "Vector DB", shape: "database", brandIcon: "qdrant" },
        { id: "user", label: "User Query", shape: "user" },
        { id: "prompt", label: "Context Builder", shape: "rounded", group: "Generation" },
        { id: "llm", label: "LLM", shape: "cloud", brandIcon: "llm", group: "Generation" }
      ],
      edges: [
        { source: "docs", target: "embed", label: "Chunk" },
        { source: "embed", target: "vdb", label: "Upsert" },
        { source: "user", target: "vdb", label: "Top-K" },
        { source: "vdb", target: "prompt", label: "Chunks" },
        { source: "user", target: "prompt", label: "Query" },
        { source: "prompt", target: "llm", label: "Prompt" }
      ]
    }
  ),
  define(
    "advanced-rag",
    "Advanced RAG + Rerank",
    "AI & Data Engineering",
    "Hybrid vector + keyword retrieval followed by cross-encoder reranking.",
    {
      direction: "LR",
      title: "Advanced RAG with Reranking",
      nodes: [
        { id: "q", label: "Query", shape: "user" },
        { id: "rewrite", label: "Query Rewriter", shape: "service", brandIcon: "llm" },
        { id: "vec", label: "Dense Search", shape: "database", brandIcon: "qdrant", group: "Hybrid Retrieval" },
        { id: "bm25", label: "BM25 Search", shape: "database", brandIcon: "elasticsearch", group: "Hybrid Retrieval" },
        { id: "rerank", label: "Reranker", shape: "service", brandIcon: "huggingface" },
        { id: "llm", label: "Generator LLM", shape: "cloud", brandIcon: "openai" }
      ],
      edges: [
        { source: "q", target: "rewrite" },
        { source: "rewrite", target: "vec", label: "Vector" },
        { source: "rewrite", target: "bm25", label: "Lexical" },
        { source: "vec", target: "rerank" },
        { source: "bm25", target: "rerank" },
        { source: "rerank", target: "llm", label: "Top Context" }
      ]
    }
  ),
  define(
    "agentic-rag",
    "Agentic RAG",
    "AI & Data Engineering",
    "Reasoning agent that retrieves, grades relevance, and re-queries when needed.",
    {
      direction: "LR",
      title: "Agentic RAG Loop",
      nodes: [
        { id: "user", label: "User Goal", shape: "user" },
        { id: "agent", label: "Router Agent", shape: "service", brandIcon: "agent" },
        { id: "vdb", label: "Vector Search", shape: "database", brandIcon: "vectordb", group: "Tools" },
        { id: "web", label: "Web Search", shape: "api", brandIcon: "gateway", group: "Tools" },
        { id: "grade", label: "Sufficient?", shape: "diamond" },
        { id: "ans", label: "Final Answer", shape: "cloud", brandIcon: "llm" }
      ],
      edges: [
        { source: "user", target: "agent" },
        { source: "agent", target: "vdb", label: "Query" },
        { source: "agent", target: "web", label: "Fallback", dashed: true },
        { source: "vdb", target: "grade" },
        { source: "web", target: "grade" },
        { source: "grade", target: "ans", label: "Yes" },
        { source: "grade", target: "agent", label: "Refine", dashed: true }
      ]
    }
  ),
  define(
    "multi-agent",
    "Multi-Agent System",
    "AI & Data Engineering",
    "Supervisor orchestrating specialized research, coding, and reviewer agents.",
    {
      direction: "LR",
      title: "Multi-Agent Orchestration",
      nodes: [
        { id: "user", label: "Task Input", shape: "user" },
        { id: "sup", label: "Supervisor", shape: "service", brandIcon: "langchain" },
        { id: "res", label: "Researcher", shape: "rounded", brandIcon: "agent", group: "Specialists" },
        { id: "coder", label: "Coder Agent", shape: "rounded", brandIcon: "agent", group: "Specialists" },
        { id: "rev", label: "Reviewer", shape: "diamond", group: "Specialists" },
        { id: "out", label: "Deliverable", shape: "ellipse" }
      ],
      edges: [
        { source: "user", target: "sup" },
        { source: "sup", target: "res", label: "Plan" },
        { source: "sup", target: "coder", label: "Build" },
        { source: "res", target: "rev" },
        { source: "coder", target: "rev" },
        { source: "rev", target: "out", label: "Pass" },
        { source: "rev", target: "coder", label: "Revisions", dashed: true }
      ]
    }
  ),
  define(
    "ai-chatbot",
    "AI Chatbot Architecture",
    "AI & Data Engineering",
    "Streaming chat UI, moderation guard, memory store, and fast LLM inference.",
    {
      direction: "LR",
      title: "AI Chatbot",
      nodes: [
        { id: "ui", label: "Chat UI", shape: "user", brandIcon: "react" },
        { id: "api", label: "Chat API", shape: "api", brandIcon: "fastapi" },
        { id: "guard", label: "Safety Guard", shape: "lock", brandIcon: "firewall" },
        { id: "mem", label: "Chat Memory", shape: "database", brandIcon: "redis" },
        { id: "llm", label: "Groq LLM", shape: "cloud", brandIcon: "groq" }
      ],
      edges: [
        { source: "ui", target: "api", label: "SSE / POST" },
        { source: "api", target: "guard", label: "Check" },
        { source: "guard", target: "mem", label: "History" },
        { source: "mem", target: "llm", label: "Context" },
        { source: "llm", target: "ui", label: "Stream", dashed: true }
      ]
    }
  ),
  define(
    "llm-streaming",
    "LLM Token Streaming",
    "AI & Data Engineering",
    "Server-Sent Events streaming token chunks directly through an edge proxy.",
    {
      direction: "LR",
      title: "LLM Streaming Flow",
      nodes: [
        { id: "client", label: "Client Stream", shape: "user", brandIcon: "browser" },
        { id: "edge", label: "Edge Worker", shape: "api", brandIcon: "cloudflare" },
        { id: "router", label: "Model Router", shape: "diamond" },
        { id: "fast", label: "Fast Model", shape: "cloud", brandIcon: "groq" },
        { id: "deep", label: "Reasoning Model", shape: "cloud", brandIcon: "openai" }
      ],
      edges: [
        { source: "client", target: "edge", label: "Prompt" },
        { source: "edge", target: "router" },
        { source: "router", target: "fast", label: "Simple" },
        { source: "router", target: "deep", label: "Complex" },
        { source: "fast", target: "edge", label: "Chunks", dashed: true },
        { source: "deep", target: "edge", label: "Chunks", dashed: true }
      ]
    }
  ),
  define(
    "ml-pipeline",
    "ML Training Pipeline",
    "AI & Data Engineering",
    "Raw dataset prep, feature engineering, training, evaluation, and registry.",
    {
      direction: "LR",
      title: "ML Training Pipeline",
      nodes: [
        { id: "raw", label: "Raw Data", shape: "database", brandIcon: "storage" },
        { id: "prep", label: "Clean & Label", shape: "service", brandIcon: "python", group: "Data Prep" },
        { id: "feat", label: "Feature Store", shape: "database", group: "Data Prep" },
        { id: "train", label: "Train Model", shape: "service", brandIcon: "pytorch", group: "Training" },
        { id: "eval", label: "Meets SLA?", shape: "diamond" },
        { id: "reg", label: "Model Registry", shape: "cloud", brandIcon: "huggingface" }
      ],
      edges: [
        { source: "raw", target: "prep" },
        { source: "prep", target: "feat" },
        { source: "feat", target: "train" },
        { source: "train", target: "eval" },
        { source: "eval", target: "reg", label: "Yes" },
        { source: "eval", target: "prep", label: "Retune", dashed: true }
      ]
    }
  ),
  define(
    "mlops",
    "MLOps Lifecycle",
    "AI & Data Engineering",
    "Continuous training, serving, drift monitoring, and retraining triggers.",
    {
      direction: "LR",
      title: "MLOps Lifecycle",
      nodes: [
        { id: "repo", label: "Code & Data", shape: "rounded", brandIcon: "githubactions" },
        { id: "train", label: "CT Pipeline", shape: "service", brandIcon: "pytorch" },
        { id: "serve", label: "Model Serving", shape: "api", brandIcon: "kubernetes" },
        { id: "mon", label: "Drift Monitor", shape: "service", brandIcon: "grafana" },
        { id: "drift", label: "Drift Alert?", shape: "diamond" }
      ],
      edges: [
        { source: "repo", target: "train", label: "Trigger" },
        { source: "train", target: "serve", label: "Deploy" },
        { source: "serve", target: "mon", label: "Telemetry" },
        { source: "mon", target: "drift" },
        { source: "drift", target: "train", label: "Retrain", dashed: true }
      ]
    }
  ),
  define(
    "etl-pipeline",
    "ETL Data Pipeline",
    "AI & Data Engineering",
    "Extract from operational sources, transform in batch, and load to warehouse.",
    {
      direction: "LR",
      title: "ETL Pipeline",
      nodes: [
        { id: "pg", label: "App Postgres", shape: "database", brandIcon: "postgresql", group: "Sources" },
        { id: "api", label: "SaaS APIs", shape: "api", group: "Sources" },
        { id: "stage", label: "Extract & Stage", shape: "service", brandIcon: "pipeline" },
        { id: "tx", label: "Transform Jobs", shape: "service", brandIcon: "python" },
        { id: "dw", label: "Data Warehouse", shape: "database", group: "Serving" },
        { id: "bi", label: "BI Dashboards", shape: "rounded", brandIcon: "grafana", group: "Serving" }
      ],
      edges: [
        { source: "pg", target: "stage", label: "CDC" },
        { source: "api", target: "stage", label: "Batch" },
        { source: "stage", target: "tx" },
        { source: "tx", target: "dw", label: "Load" },
        { source: "dw", target: "bi", label: "SQL" }
      ]
    }
  ),
  define(
    "realtime-streaming",
    "Real-Time Data Streaming",
    "AI & Data Engineering",
    "Low-latency telemetry ingestion through Kafka and stream processor.",
    {
      direction: "LR",
      title: "Real-Time Streaming",
      nodes: [
        { id: "iot", label: "Events / IoT", shape: "user" },
        { id: "kafka", label: "Kafka Topics", shape: "queue", brandIcon: "kafka" },
        { id: "proc", label: "Stream Processor", shape: "service", brandIcon: "go" },
        { id: "redis", label: "Hot Metrics", shape: "cache", brandIcon: "redis", group: "Sinks" },
        { id: "db", label: "Cold Storage", shape: "database", brandIcon: "storage", group: "Sinks" },
        { id: "alert", label: "Alert Engine", shape: "api", brandIcon: "prometheus", group: "Sinks" }
      ],
      edges: [
        { source: "iot", target: "kafka", label: "Ingest" },
        { source: "kafka", target: "proc", label: "Stream" },
        { source: "proc", target: "redis", label: "Window" },
        { source: "proc", target: "db", label: "Archive", dashed: true },
        { source: "proc", target: "alert", label: "Anomaly", dashed: true }
      ]
    }
  ),
  define(
    "computer-vision",
    "Computer Vision Pipeline",
    "AI & Data Engineering",
    "Frame capture, preprocessing, neural detector, and post-processing.",
    {
      direction: "LR",
      title: "Computer Vision Pipeline",
      nodes: [
        { id: "cam", label: "Video / Image", shape: "rounded" },
        { id: "pre", label: "Preprocess", shape: "service", brandIcon: "python" },
        { id: "model", label: "Vision Model", shape: "service", brandIcon: "pytorch" },
        { id: "post", label: "NMS & Filter", shape: "rounded" },
        { id: "out", label: "Detections DB", shape: "database", brandIcon: "postgresql" }
      ],
      edges: [
        { source: "cam", target: "pre", label: "Frames" },
        { source: "pre", target: "model", label: "Tensors" },
        { source: "model", target: "post", label: "Boxes" },
        { source: "post", target: "out", label: "Store" }
      ]
    }
  ),

  // ── BACKEND & DISTRIBUTED SYSTEMS (7) ──────────────────────────
  define(
    "rest-api",
    "REST API Design",
    "Backend & Distributed Systems",
    "Layered controller, validation, domain service, repository, and DB.",
    {
      direction: "LR",
      title: "REST API Layers",
      nodes: [
        { id: "client", label: "Client", shape: "user", brandIcon: "browser" },
        { id: "mw", label: "Auth & Zod", shape: "lock", brandIcon: "firewall", group: "API Layer" },
        { id: "ctrl", label: "Controller", shape: "api", brandIcon: "typescript", group: "API Layer" },
        { id: "svc", label: "Domain Service", shape: "service", group: "Core" },
        { id: "repo", label: "Repository", shape: "rounded", group: "Core" },
        { id: "db", label: "Postgres", shape: "database", brandIcon: "postgresql" }
      ],
      edges: [
        { source: "client", target: "mw", label: "HTTP" },
        { source: "mw", target: "ctrl" },
        { source: "ctrl", target: "svc" },
        { source: "svc", target: "repo" },
        { source: "repo", target: "db", label: "SQL" }
      ]
    }
  ),
  define(
    "websockets",
    "WebSocket Realtime",
    "Backend & Distributed Systems",
    "Stateful WebSocket servers synchronized across nodes via Redis Pub/Sub.",
    {
      direction: "LR",
      title: "WebSocket Architecture",
      nodes: [
        { id: "c1", label: "Client A", shape: "user", brandIcon: "browser", group: "Clients" },
        { id: "c2", label: "Client B", shape: "user", brandIcon: "browser", group: "Clients" },
        { id: "ws1", label: "WS Node 1", shape: "service", brandIcon: "nodejs", group: "Gateway Pool" },
        { id: "ws2", label: "WS Node 2", shape: "service", brandIcon: "nodejs", group: "Gateway Pool" },
        { id: "pub", label: "Redis Pub/Sub", shape: "queue", brandIcon: "redis" }
      ],
      edges: [
        { source: "c1", target: "ws1", label: "WSS" },
        { source: "c2", target: "ws2", label: "WSS" },
        { source: "ws1", target: "pub", label: "Publish" },
        { source: "pub", target: "ws2", label: "Fanout", dashed: true }
      ]
    }
  ),
  define(
    "redis-cache-aside",
    "Redis Cache-Aside",
    "Backend & Distributed Systems",
    "Read-through miss handling and write invalidation pattern.",
    {
      direction: "LR",
      title: "Cache-Aside Pattern",
      nodes: [
        { id: "api", label: "Service API", shape: "service", brandIcon: "nodejs" },
        { id: "check", label: "In Redis?", shape: "diamond" },
        { id: "redis", label: "Redis", shape: "cache", brandIcon: "redis" },
        { id: "db", label: "Database", shape: "database", brandIcon: "postgresql" },
        { id: "res", label: "Response", shape: "ellipse" }
      ],
      edges: [
        { source: "api", target: "redis", label: "GET key" },
        { source: "redis", target: "check" },
        { source: "check", target: "res", label: "Hit" },
        { source: "check", target: "db", label: "Miss" },
        { source: "db", target: "redis", label: "SET TTL", dashed: true },
        { source: "db", target: "res", label: "Return" }
      ]
    }
  ),
  define(
    "message-queue",
    "Job Queue & DLQ",
    "Backend & Distributed Systems",
    "Producer enqueueing jobs with retry loop and dead-letter queue.",
    {
      direction: "LR",
      title: "Queue with Retry & DLQ",
      nodes: [
        { id: "pub", label: "Producer API", shape: "api" },
        { id: "q", label: "Main Queue", shape: "queue", brandIcon: "queue" },
        { id: "wrk", label: "Worker Pool", shape: "service", brandIcon: "go" },
        { id: "ok", label: "Success?", shape: "diamond" },
        { id: "done", label: "Ack Complete", shape: "ellipse" },
        { id: "dlq", label: "Dead Letter Q", shape: "queue" }
      ],
      edges: [
        { source: "pub", target: "q", label: "Enqueue" },
        { source: "q", target: "wrk", label: "Poll" },
        { source: "wrk", target: "ok" },
        { source: "ok", target: "done", label: "Yes" },
        { source: "ok", target: "dlq", label: "Max retries", dashed: true },
        { source: "ok", target: "q", label: "Retry", dashed: true }
      ]
    }
  ),
  define(
    "auth-flow",
    "Authentication & OAuth Flow",
    "Backend & Distributed Systems",
    "Session validation, token exchange, and role-based access check.",
    {
      direction: "LR",
      title: "Auth & RBAC Flow",
      nodes: [
        { id: "user", label: "User Browser", shape: "user", brandIcon: "browser" },
        { id: "idp", label: "Auth Provider", shape: "lock", brandIcon: "supabase" },
        { id: "api", label: "Protected API", shape: "api", brandIcon: "gateway" },
        { id: "check", label: "Valid Role?", shape: "diamond" },
        { id: "ok", label: "Serve Resource", shape: "service" },
        { id: "deny", label: "403 Forbidden", shape: "ellipse" }
      ],
      edges: [
        { source: "user", target: "idp", label: "Sign in" },
        { source: "idp", target: "user", label: "JWT", dashed: true },
        { source: "user", target: "api", label: "Bearer" },
        { source: "api", target: "check" },
        { source: "check", target: "ok", label: "Allow" },
        { source: "check", target: "deny", label: "Deny" }
      ]
    }
  ),
  define(
    "db-replication",
    "Database Replication",
    "Backend & Distributed Systems",
    "Primary write node replicating WAL changes to read replicas and backup.",
    {
      direction: "LR",
      title: "Primary-Replica DB",
      nodes: [
        { id: "app", label: "App Servers", shape: "service", brandIcon: "server" },
        { id: "pri", label: "Primary DB\n(Read/Write)", shape: "database", brandIcon: "postgresql" },
        { id: "r1", label: "Read Replica 1", shape: "database", brandIcon: "postgresql", group: "Read Pool" },
        { id: "r2", label: "Read Replica 2", shape: "database", brandIcon: "postgresql", group: "Read Pool" },
        { id: "bak", label: "Point-in-Time\nBackup", shape: "database", brandIcon: "storage" }
      ],
      edges: [
        { source: "app", target: "pri", label: "Writes" },
        { source: "app", target: "r1", label: "Reads" },
        { source: "app", target: "r2", label: "Reads" },
        { source: "pri", target: "r1", label: "WAL", dashed: true },
        { source: "pri", target: "r2", label: "WAL", dashed: true },
        { source: "pri", target: "bak", label: "Snapshot", dashed: true }
      ]
    }
  ),
  define(
    "collab-editing",
    "Collaborative Editing (CRDT)",
    "Backend & Distributed Systems",
    "Concurrent clients syncing Yjs CRDT deltas via a Durable Object room.",
    {
      direction: "LR",
      title: "Realtime CRDT Sync",
      nodes: [
        { id: "u1", label: "Author Browser", shape: "user", brandIcon: "browser", group: "Peers" },
        { id: "u2", label: "Guest Browser", shape: "user", brandIcon: "browser", group: "Peers" },
        { id: "edge", label: "Auth Worker", shape: "lock", brandIcon: "cloudflare" },
        { id: "do", label: "Room DO\n(Yjs + SQLite)", shape: "database", brandIcon: "sqlite" },
        { id: "meta", label: "Permissions DB", shape: "database", brandIcon: "supabase" }
      ],
      edges: [
        { source: "u1", target: "edge", label: "WS + JWT" },
        { source: "u2", target: "edge", label: "WS + Guest" },
        { source: "edge", target: "meta", label: "Check ACL" },
        { source: "edge", target: "do", label: "CRDT Delta" }
      ]
    }
  ),

  // ── GENERAL DIAGRAMS (8) ───────────────────────────────────────
  define(
    "flowchart",
    "Process Flowchart",
    "General Diagrams",
    "Start-to-finish workflow with a validation decision and retry loop.",
    {
      direction: "LR",
      title: "Approval Flowchart",
      nodes: [
        { id: "start", label: "Start", shape: "ellipse" },
        { id: "draft", label: "Draft Proposal", shape: "rounded" },
        { id: "review", label: "Approved?", shape: "diamond" },
        { id: "publish", label: "Publish", shape: "rounded" },
        { id: "done", label: "Complete", shape: "ellipse" }
      ],
      edges: [
        { source: "start", target: "draft" },
        { source: "draft", target: "review" },
        { source: "review", target: "publish", label: "Yes" },
        { source: "review", target: "draft", label: "Revise", dashed: true },
        { source: "publish", target: "done" }
      ]
    }
  ),
  define(
    "sequence-flow",
    "Request Sequence",
    "General Diagrams",
    "Step-by-step interaction across client, gateway, service, and store.",
    {
      direction: "TB",
      title: "Request Sequence",
      nodes: [
        { id: "s1", label: "1. Client sends POST /items", shape: "rounded" },
        { id: "s2", label: "2. Gateway verifies token", shape: "lock" },
        { id: "s3", label: "3. Service validates schema", shape: "service" },
        { id: "s4", label: "4. DB commits transaction", shape: "database" },
        { id: "s5", label: "5. Return 201 Created", shape: "ellipse" }
      ],
      edges: [
        { source: "s1", target: "s2", label: "HTTPS" },
        { source: "s2", target: "s3", label: "Auth OK" },
        { source: "s3", target: "s4", label: "INSERT" },
        { source: "s4", target: "s5", label: "Row ID" }
      ]
    }
  ),
  define(
    "class-diagram",
    "Class Hierarchy",
    "General Diagrams",
    "Core domain entities and inheritance/composition relationships.",
    {
      direction: "TB",
      title: "Domain Class Diagram",
      nodes: [
        { id: "entity", label: "BaseEntity\n+ id: string\n+ updatedAt: Date", shape: "rectangle" },
        { id: "doc", label: "Document\n+ title: string\n+ epoch: number", shape: "rectangle" },
        { id: "user", label: "User\n+ email: string\n+ role: Role", shape: "rectangle" },
        { id: "share", label: "ShareLink\n+ tokenHash: string\n+ role: viewer|editor", shape: "rectangle" }
      ],
      edges: [
        { source: "doc", target: "entity", label: "extends" },
        { source: "user", target: "entity", label: "extends" },
        { source: "user", target: "doc", label: "owns" },
        { source: "doc", target: "share", label: "has 0..1" }
      ]
    }
  ),
  define(
    "er-diagram",
    "ER Database Schema",
    "General Diagrams",
    "Relational tables with primary and foreign key relationships.",
    {
      direction: "LR",
      title: "Database ER Schema",
      nodes: [
        { id: "users", label: "users\nPK id\nemail, name", shape: "database" },
        { id: "members", label: "document_members\nFK doc_id\nFK user_id, role", shape: "rectangle" },
        { id: "docs", label: "documents\nPK id\ntitle, owner_id", shape: "database" },
        { id: "ver", label: "document_versions\nPK id\nFK doc_id, label", shape: "database" }
      ],
      edges: [
        { source: "users", target: "members", label: "1 : N" },
        { source: "docs", target: "members", label: "1 : N" },
        { source: "docs", target: "ver", label: "1 : N" }
      ]
    }
  ),
  define(
    "decision-tree",
    "Decision Tree",
    "General Diagrams",
    "Multi-level diagnostic branching tree for triage or architecture choices.",
    {
      direction: "TB",
      title: "Caching Decision Tree",
      nodes: [
        { id: "q1", label: "Read heavy?", shape: "diamond" },
        { id: "skip", label: "Skip Cache", shape: "ellipse" },
        { id: "q2", label: "Shared across nodes?", shape: "diamond" },
        { id: "mem", label: "In-Memory Map", shape: "rounded" },
        { id: "redis", label: "Use Redis", shape: "cache", brandIcon: "redis" }
      ],
      edges: [
        { source: "q1", target: "skip", label: "No" },
        { source: "q1", target: "q2", label: "Yes" },
        { source: "q2", target: "mem", label: "No" },
        { source: "q2", target: "redis", label: "Yes" }
      ]
    }
  ),
  define(
    "network-topology",
    "Network Topology",
    "General Diagrams",
    "Segmented firewall, DMZ, internal subnet, and database zone.",
    {
      direction: "LR",
      title: "Network Topology",
      nodes: [
        { id: "inet", label: "Internet", shape: "cloud" },
        { id: "fw", label: "Perimeter FW", shape: "lock", brandIcon: "firewall" },
        { id: "dmz", label: "DMZ Proxy", shape: "api", brandIcon: "nginx", group: "DMZ" },
        { id: "app", label: "App Subnet", shape: "service", brandIcon: "server", group: "Private LAN" },
        { id: "db", label: "DB Subnet", shape: "database", brandIcon: "postgresql", group: "Private LAN" }
      ],
      edges: [
        { source: "inet", target: "fw", label: "443" },
        { source: "fw", target: "dmz" },
        { source: "dmz", target: "app", label: "Internal" },
        { source: "app", target: "db", label: "SQL" }
      ]
    }
  ),
  define(
    "swimlanes",
    "Cross-Team Swimlanes",
    "General Diagrams",
    "Handoffs across Product, Engineering, and QA boundaries.",
    {
      direction: "LR",
      title: "Delivery Swimlanes",
      nodes: [
        { id: "spec", label: "Write Spec", shape: "rounded", group: "Product" },
        { id: "design", label: "UI Design", shape: "rounded", group: "Product" },
        { id: "impl", label: "Build Feature", shape: "service", group: "Engineering" },
        { id: "pr", label: "Code Review", shape: "service", group: "Engineering" },
        { id: "qa", label: "Browser QA", shape: "diamond", group: "QA" },
        { id: "ship", label: "Release", shape: "ellipse", group: "QA" }
      ],
      edges: [
        { source: "spec", target: "design" },
        { source: "design", target: "impl", label: "Handoff" },
        { source: "impl", target: "pr" },
        { source: "pr", target: "qa" },
        { source: "qa", target: "ship", label: "Pass" },
        { source: "qa", target: "impl", label: "Bugfix", dashed: true }
      ]
    }
  ),
  define(
    "mind-map",
    "System Mind Map",
    "General Diagrams",
    "Central idea branching into core pillars and sub-initiatives.",
    {
      direction: "LR",
      title: "Product Roadmap Map",
      nodes: [
        { id: "core", label: "WriterFlow 2.0", shape: "ellipse" },
        { id: "w", label: "Writing UX", shape: "rounded", group: "Core" },
        { id: "d", label: "Diagrams", shape: "rounded", group: "Core" },
        { id: "v", label: "Voice", shape: "rounded", group: "Core" },
        { id: "ai", label: "AI Diagrams", shape: "cloud", brandIcon: "groq", group: "Growth" },
        { id: "tpl", label: "Templates", shape: "rounded", group: "Growth" },
        { id: "lk", label: "LiveKit Rooms", shape: "service", group: "Growth" }
      ],
      edges: [
        { source: "core", target: "w" },
        { source: "core", target: "d" },
        { source: "core", target: "v" },
        { source: "d", target: "ai" },
        { source: "d", target: "tpl" },
        { source: "v", target: "lk" }
      ]
    }
  )
];

const layoutCache = new Map<string, Graph>();

export function getLaidOutTemplate(template: DiagramTemplate): Graph {
  const cached = layoutCache.get(template.id);
  if (cached) return cached;
  const computed = styleGeneratedGraph(layoutGraph(template.graph, { force: true, createFrames: true }));
  layoutCache.set(template.id, computed);
  return computed;
}

