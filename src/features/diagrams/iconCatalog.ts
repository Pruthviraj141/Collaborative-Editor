export type IconCategory =
  | "Cloud"
  | "Frontend"
  | "Backend"
  | "Languages"
  | "Data"
  | "DevOps"
  | "AI & ML"
  | "Infrastructure";

export type ArchitectureIcon = {
  slug: string;
  name: string;
  category: IconCategory;
  color: string;
  /** Badge short label rendered inside crisp rounded icon mark, or SVG path data for 24x24 viewBox */
  d?: string;
  /** Stroke-based path (Lucide-style infra glyphs) vs filled brand glyph */
  stroke?: boolean;
  /** Optional monogram fallback for crisp recognizable technology badges */
  monogram?: string;
  keywords: string;
  source: "simple-icons" | "lucide" | "writerflow";
};

/**
 * Curated, lightweight architecture logos and infrastructure icons.
 * Loaded lazily via dynamic import() so initial document startup pays 0 kB.
 */
export const ARCHITECTURE_ICONS: readonly ArchitectureIcon[] = [
  // Cloud Platforms
  {
    slug: "aws",
    name: "AWS",
    category: "Cloud",
    color: "#FF9900",
    monogram: "AWS",
    keywords: "amazon web services cloud ec2 s3 lambda",
    source: "writerflow"
  },
  {
    slug: "azure",
    name: "Azure",
    category: "Cloud",
    color: "#0078D4",
    d: "M13.05 4.24 6.56 18.05 2 18l5.09-8.76 5.96-5Zm1.19 2.34L22 19.76H6.74l7.5-13.18Z",
    keywords: "microsoft cloud azure aks blob",
    source: "writerflow"
  },
  {
    slug: "gcp",
    name: "Google Cloud",
    category: "Cloud",
    color: "#4285F4",
    d: "M12.2 6.3a5.2 5.2 0 0 1 5 3.8A4 4 0 0 1 17 18H7.2a4.4 4.4 0 0 1-.8-8.7 5.2 5.2 0 0 1 5.8-3Z",
    stroke: true,
    keywords: "google cloud platform gcp gke run bigquery",
    source: "lucide"
  },
  {
    slug: "cloudflare",
    name: "Cloudflare",
    category: "Cloud",
    color: "#F38020",
    d: "M16.5 16.5H6.2a3.5 3.5 0 0 1-.5-6.95A4.6 4.6 0 0 1 14.4 8a3.2 3.2 0 0 1 2.1 8.5Zm2.4-2.4a2.2 2.2 0 0 0 .9-4.1",
    stroke: true,
    keywords: "cf workers durable objects cdn r2 edge",
    source: "writerflow"
  },
  {
    slug: "vercel",
    name: "Vercel",
    category: "Cloud",
    color: "#111827",
    d: "M12 4 21 19.5H3L12 4Z",
    keywords: "deploy hosting edge nextjs frontend",
    source: "simple-icons"
  },
  {
    slug: "supabase",
    name: "Supabase",
    category: "Cloud",
    color: "#3ECF8E",
    d: "M13.5 3 5.2 13.4c-.4.5 0 1.2.6 1.2h6.1l-.7 6.4 8.6-10.4c.4-.5 0-1.2-.6-1.2h-6.3L13.5 3Z",
    keywords: "postgres auth storage baas realtime",
    source: "writerflow"
  },

  // Frontend
  {
    slug: "react",
    name: "React",
    category: "Frontend",
    color: "#087EA4",
    d: "M12 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Zm0-2.7c4.4 0 8 2 8 4.5s-3.6 4.5-8 4.5-8-2-8-4.5 3.6-4.5 8-4.5Z",
    stroke: true,
    keywords: "ui frontend library jsx spa",
    source: "writerflow"
  },
  {
    slug: "nextjs",
    name: "Next.js",
    category: "Frontend",
    color: "#111827",
    monogram: "N",
    keywords: "react ssr framework vercel fullstack",
    source: "writerflow"
  },
  {
    slug: "vite",
    name: "Vite",
    category: "Frontend",
    color: "#646CFF",
    d: "M4 5.5 12 20l8-14.5-8 2-8-2Zm9.2 1.2L11 12.2h3L11.8 17",
    stroke: true,
    keywords: "bundler build dev server frontend",
    source: "writerflow"
  },
  {
    slug: "tailwind",
    name: "Tailwind CSS",
    category: "Frontend",
    color: "#06B6D4",
    d: "M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35.98 1 2.09 2.15 4.59 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.91-1.35C15.61 7.15 14.5 6 12 6ZM7 12c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.3.74 1.91 1.35C8.39 16.85 9.5 18 12 18c2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.91-1.35C10.61 13.15 9.5 12 7 12Z",
    keywords: "css styles utility ui design",
    source: "simple-icons"
  },

  // Backend Frameworks
  {
    slug: "nodejs",
    name: "Node.js",
    category: "Backend",
    color: "#339933",
    d: "M12 2.5 20.5 7.4v9.2L12 21.5l-8.5-4.9V7.4L12 2.5Z",
    stroke: true,
    keywords: "node js javascript runtime server express hono",
    source: "writerflow"
  },
  {
    slug: "fastapi",
    name: "FastAPI",
    category: "Backend",
    color: "#009688",
    d: "M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9Zm-.8 4.2h4.2L12.8 11H15l-4.2 6 .8-4.5H9.4l1.8-5.3Z",
    keywords: "python api async rest pydantic",
    source: "writerflow"
  },
  {
    slug: "springboot",
    name: "Spring Boot",
    category: "Backend",
    color: "#6DB33F",
    d: "M19 5c-4 1-11 2.4-13 9a6.5 6.5 0 0 0 9.4 5.2c3.7-2 4.6-8.4 3.6-14.2ZM7 17l7-7",
    stroke: true,
    keywords: "java jvm backend microservice spring",
    source: "writerflow"
  },
  {
    slug: "nginx",
    name: "Nginx",
    category: "Backend",
    color: "#009639",
    d: "M12 2.5 20.5 7.4v9.2L12 21.5l-8.5-4.9V7.4L12 2.5ZM9 15V9l6 6V9",
    stroke: true,
    keywords: "reverse proxy load balancer ingress web server",
    source: "writerflow"
  },

  // Languages
  {
    slug: "python",
    name: "Python",
    category: "Languages",
    color: "#3776AB",
    monogram: "Py",
    keywords: "language script ml ai data backend",
    source: "writerflow"
  },
  {
    slug: "java",
    name: "Java",
    category: "Languages",
    color: "#E76F00",
    monogram: "Jv",
    keywords: "jvm enterprise backend language",
    source: "writerflow"
  },
  {
    slug: "javascript",
    name: "JavaScript",
    category: "Languages",
    color: "#EAB308",
    monogram: "JS",
    keywords: "ecmascript browser node web language",
    source: "writerflow"
  },
  {
    slug: "typescript",
    name: "TypeScript",
    category: "Languages",
    color: "#3178C6",
    monogram: "TS",
    keywords: "typed javascript web backend frontend",
    source: "writerflow"
  },
  {
    slug: "go",
    name: "Go",
    category: "Languages",
    color: "#00ADD8",
    monogram: "Go",
    keywords: "golang backend microservice concurrency",
    source: "writerflow"
  },
  {
    slug: "rust",
    name: "Rust",
    category: "Languages",
    color: "#B45309",
    monogram: "Rs",
    keywords: "systems wasm fast safe language",
    source: "writerflow"
  },

  // Data & Storage
  {
    slug: "postgresql",
    name: "PostgreSQL",
    category: "Data",
    color: "#4169E1",
    monogram: "PG",
    keywords: "postgres sql relational database rdbms",
    source: "writerflow"
  },
  {
    slug: "mongodb",
    name: "MongoDB",
    category: "Data",
    color: "#47A248",
    d: "M12 3s5 5.4 5 10.5c0 3.7-2.2 6.2-5 7.5-2.8-1.3-5-3.8-5-7.5C7 8.4 12 3 12 3Zm0 4v14",
    stroke: true,
    keywords: "mongo nosql document database atlas",
    source: "writerflow"
  },
  {
    slug: "mysql",
    name: "MySQL",
    category: "Data",
    color: "#4479A1",
    monogram: "My",
    keywords: "sql relational database mariadb",
    source: "writerflow"
  },
  {
    slug: "redis",
    name: "Redis",
    category: "Data",
    color: "#DC382D",
    d: "m12 4 8 4-8 4-8-4 8-4Zm-8 8 8 4 8-4M4 16l8 4 8-4",
    stroke: true,
    keywords: "cache memory key value pubsub stream",
    source: "lucide"
  },
  {
    slug: "sqlite",
    name: "SQLite",
    category: "Data",
    color: "#003B57",
    monogram: "SQ",
    keywords: "embedded local d1 sql database durable object",
    source: "writerflow"
  },
  {
    slug: "qdrant",
    name: "Qdrant",
    category: "Data",
    color: "#DC244C",
    d: "M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8L12 3.5Zm0 4.5-3.5 2v4l3.5 2 3.5-2v-4L12 8Z",
    stroke: true,
    keywords: "vector database embeddings rag similarity search",
    source: "writerflow"
  },
  {
    slug: "elasticsearch",
    name: "Elasticsearch",
    category: "Data",
    color: "#005571",
    d: "M10.5 10.5a5 5 0 1 1 7.1 0 5 5 0 0 1-7.1 0ZM4.5 19.5l4.4-4.4",
    stroke: true,
    keywords: "search index log analytics elastic",
    source: "lucide"
  },
  {
    slug: "kafka",
    name: "Kafka",
    category: "Data",
    color: "#231F20",
    d: "M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0-6v6m0 4v6M6.5 7l4 3.5m3 3L17.5 17M17.5 7l-4 3.5m-3 3L6.5 17",
    stroke: true,
    keywords: "event streaming topic broker queue pubsub",
    source: "writerflow"
  },

  // DevOps
  {
    slug: "docker",
    name: "Docker",
    category: "DevOps",
    color: "#2496ED",
    d: "M4 13h16c-.5 4-3.5 6-8 6s-7.5-2-8-6Zm2-3h3v3H6v-3Zm4 0h3v3h-3v-3Zm4 0h3v3h-3v-3Zm-4-3h3v3h-3V7Z",
    stroke: true,
    keywords: "container image compose build",
    source: "writerflow"
  },
  {
    slug: "kubernetes",
    name: "Kubernetes",
    category: "DevOps",
    color: "#326CE5",
    d: "M12 3 19.5 7v10L12 21l-7.5-4V7L12 3Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v5m0 8v5M4.5 7l4 2.5m7 5 4 2.5M19.5 7l-4 2.5m-7 5-4 2.5",
    stroke: true,
    keywords: "k8s cluster pods orchestration helm",
    source: "writerflow"
  },
  {
    slug: "githubactions",
    name: "GitHub Actions",
    category: "DevOps",
    color: "#2088FF",
    d: "M6 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0-8a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM8 8h8M8 9.5l8 5",
    stroke: true,
    keywords: "ci cd pipeline workflow deploy github",
    source: "lucide"
  },
  {
    slug: "terraform",
    name: "Terraform",
    category: "DevOps",
    color: "#7B42BC",
    d: "M4 4l5.2 3v6L4 10V4Zm6.2 3.5L15.4 10v6l-5.2-3V7.5Zm6.2-3L21.5 7v6l-5.1-3V4.5Zm-6.2 12L15.4 19v3l-5.2-3v-2.5Z",
    keywords: "iac infrastructure code cloud provision",
    source: "writerflow"
  },
  {
    slug: "prometheus",
    name: "Prometheus",
    category: "DevOps",
    color: "#E6522C",
    d: "M12 4a8 8 0 1 0 8 8 8 8 0 0 0-8-8Zm0 3c1.5 2 3 3.4 3 5.5a3 3 0 0 1-6 0C9 10.4 10.5 9 12 7Z",
    stroke: true,
    keywords: "metrics monitoring alerting observability",
    source: "writerflow"
  },
  {
    slug: "grafana",
    name: "Grafana",
    category: "DevOps",
    color: "#F46800",
    d: "M4 18V6m0 12h16M7 14l3-4 4 3 4-5",
    stroke: true,
    keywords: "dashboard observability telemetry metrics",
    source: "lucide"
  },

  // AI & ML
  {
    slug: "openai",
    name: "OpenAI",
    category: "AI & ML",
    color: "#10A37F",
    d: "M12 3a3 3 0 0 1 2.6 1.5 3 3 0 0 1 4.1 1.5 3 3 0 0 1 .4 3.9 3 3 0 0 1-1.1 4.1 3 3 0 0 1-2 3.6 3 3 0 0 1-4 1.4 3 3 0 0 1-4 0 3 3 0 0 1-2-3.6 3 3 0 0 1-1.1-4.1A3 3 0 0 1 5.3 6a3 3 0 0 1 4.1-1.5A3 3 0 0 1 12 3Z",
    stroke: true,
    keywords: "gpt llm model ai chat completions",
    source: "writerflow"
  },
  {
    slug: "groq",
    name: "Groq",
    category: "AI & ML",
    color: "#F55036",
    monogram: "Gq",
    keywords: "fast llm inference lpu llama ai",
    source: "writerflow"
  },
  {
    slug: "pytorch",
    name: "PyTorch",
    category: "AI & ML",
    color: "#EE4C2C",
    d: "M15 4.5 18 7.5a6.5 6.5 0 1 1-9.2 0L12 4.3m3.8 1.2h.01",
    stroke: true,
    keywords: "deep learning ml training tensor gpu",
    source: "writerflow"
  },
  {
    slug: "huggingface",
    name: "Hugging Face",
    category: "AI & ML",
    color: "#D97706",
    monogram: "HF",
    keywords: "transformers models embeddings datasets ml",
    source: "writerflow"
  },
  {
    slug: "langchain",
    name: "LangChain",
    category: "AI & ML",
    color: "#1C3C3C",
    d: "M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11 7.3M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7L13 16.7",
    stroke: true,
    keywords: "rag agents chains orchestration llm",
    source: "lucide"
  },
  {
    slug: "llm",
    name: "LLM Model",
    category: "AI & ML",
    color: "#7C3AED",
    d: "M12 3l1.9 4.7L19 9.5l-4.2 3 1.4 5L12 14.7 7.8 17.5l1.4-5L5 9.5l5.1-1.8L12 3Z",
    stroke: true,
    keywords: "ai language model inference prompt",
    source: "lucide"
  },
  {
    slug: "agent",
    name: "AI Agent",
    category: "AI & ML",
    color: "#4F46E5",
    d: "M12 4v3M7 9h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2.5 5h.01M14.5 14h.01M9.5 17h5",
    stroke: true,
    keywords: "autonomous bot tool calling multi agent",
    source: "lucide"
  },
  {
    slug: "embeddings",
    name: "Embeddings",
    category: "AI & ML",
    color: "#0284C7",
    d: "M5 7h4v4H5V7Zm10 0h4v4h-4V7ZM10 14h4v4h-4v-4ZM9 9h6m-4 2 1 3m1-3-1 3",
    stroke: true,
    keywords: "vector encoder semantic chunking rag",
    source: "lucide"
  },
  {
    slug: "vectordb",
    name: "Vector DB",
    category: "AI & ML",
    color: "#0D9488",
    d: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
    stroke: true,
    keywords: "vector index retrieval pinecone pgvector weaviate",
    source: "lucide"
  },

  // Generic Infrastructure
  {
    slug: "server",
    name: "Server",
    category: "Infrastructure",
    color: "#334155",
    d: "M4 5h16v6H4V5Zm0 8h16v6H4v-6Zm3-5h.01M7 16h.01",
    stroke: true,
    keywords: "compute host node backend machine vm",
    source: "lucide"
  },
  {
    slug: "database",
    name: "Database",
    category: "Infrastructure",
    color: "#1D4ED8",
    d: "M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Zm0 0v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3",
    stroke: true,
    keywords: "db storage sql table persistence",
    source: "lucide"
  },
  {
    slug: "queue",
    name: "Message Queue",
    category: "Infrastructure",
    color: "#B45309",
    d: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
    stroke: true,
    keywords: "sqs rabbitmq broker async job worker",
    source: "lucide"
  },
  {
    slug: "cache",
    name: "Cache",
    category: "Infrastructure",
    color: "#DC2626",
    d: "M13 3 4 14h7l-1 7 9-11h-7l1-7Z",
    stroke: true,
    keywords: "fast memory cdn kv redis",
    source: "lucide"
  },
  {
    slug: "firewall",
    name: "Firewall / WAF",
    category: "Infrastructure",
    color: "#BE123C",
    d: "M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z",
    stroke: true,
    keywords: "security shield waf auth tls protection",
    source: "lucide"
  },
  {
    slug: "loadbalancer",
    name: "Load Balancer",
    category: "Infrastructure",
    color: "#0F766E",
    d: "M4 12h6m0 0 6-6m-6 6 6 6m-6-6h10m-4-6h4m-4 12h4",
    stroke: true,
    keywords: "lb traffic routing distributor proxy",
    source: "lucide"
  },
  {
    slug: "gateway",
    name: "API Gateway",
    category: "Infrastructure",
    color: "#0369A1",
    d: "M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9ZM3.5 9h17M3.5 15h17M12 3c2.5 2.7 4 5.8 4 9s-1.5 6.3-4 9c-2.5-2.7-4-5.8-4-9s1.5-6.3 4-9Z",
    stroke: true,
    keywords: "api edge router ingress rest graphql",
    source: "lucide"
  },
  {
    slug: "storage",
    name: "Object Storage",
    category: "Infrastructure",
    color: "#15803D",
    d: "M4 7h16v12H4V7Zm0 0 3-3h10l3 3M9 12h6",
    stroke: true,
    keywords: "s3 r2 blob bucket files cdn",
    source: "lucide"
  },
  {
    slug: "browser",
    name: "Web Client",
    category: "Infrastructure",
    color: "#475569",
    d: "M4 5h16v14H4V5Zm0 4h16M7 7h.01M10 7h.01",
    stroke: true,
    keywords: "browser frontend desktop client user",
    source: "lucide"
  },
  {
    slug: "mobile",
    name: "Mobile App",
    category: "Infrastructure",
    color: "#475569",
    d: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm5 15h.01",
    stroke: true,
    keywords: "ios android phone app client",
    source: "lucide"
  },
  {
    slug: "pipeline",
    name: "ETL Pipeline",
    category: "Infrastructure",
    color: "#6D28D9",
    d: "M4 6h5v5H4V6Zm11 7h5v5h-5v-5ZM9 8.5h3.5a2 2 0 0 1 2 2V15.5h.5",
    stroke: true,
    keywords: "data transform workflow batch stream",
    source: "lucide"
  },
  {
    slug: "monitoring",
    name: "Observability",
    category: "Infrastructure",
    color: "#0F766E",
    d: "M3 12h4l2.5-6 4.5 12 2.5-6H21",
    stroke: true,
    keywords: "logs traces alerts pulse telemetry",
    source: "lucide"
  }
];

export const ICON_CATEGORIES: readonly IconCategory[] = [
  "Cloud",
  "Frontend",
  "Backend",
  "Languages",
  "Data",
  "DevOps",
  "AI & ML",
  "Infrastructure"
];

export const ICON_MAP: ReadonlyMap<string, ArchitectureIcon> = new Map(
  ARCHITECTURE_ICONS.map((icon) => [icon.slug, icon])
);

export function searchIcons(query: string, category?: IconCategory | "All"): ArchitectureIcon[] {
  const q = query.trim().toLowerCase();
  return ARCHITECTURE_ICONS.filter((icon) => {
    if (category && category !== "All" && icon.category !== category) return false;
    if (!q) return true;
    return (
      icon.name.toLowerCase().includes(q) ||
      icon.slug.includes(q) ||
      icon.keywords.includes(q) ||
      icon.category.toLowerCase().includes(q)
    );
  });
}

