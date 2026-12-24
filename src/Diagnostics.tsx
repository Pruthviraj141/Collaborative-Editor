import { lazy, Suspense, useState } from "react";
const Diagram = lazy(() => import("./features/diagrams/Prototype"));
export default function Diagnostics() {
  const [health, setHealth] = useState("Not checked");
  const [diagram, setDiagram] = useState(false);
  return (
    <main>
      <header>
        <strong>
          WriterFlow <small>2.0</small>
        </strong>
        <span>Phase zero · development foundation</span>
      </header>
      <h1>A clearer place to think together.</h1>
      <p>
        The application foundation is ready for integration work. These controls verify the local
        runtime; they do not represent completed product features.
      </p>
      <section>
        <button
          onClick={() =>
            void import("./features/voice/client")
              .then((m) => m.loadVoiceClient())
              .then((m) => setHealth(`LiveKit browser SDK: ${Boolean(m.Room)}`))
          }
        >
          Check voice SDK bundle
        </button>
        <h2>Development diagnostics</h2>
        <button
          onClick={() =>
            void fetch("/api/health")
              .then((r) => r.json())
              .then((v) => setHealth(JSON.stringify(v)))
          }
        >
          Check Worker configuration
        </button>
        <button
          onClick={() =>
            void fetch("/api/prototypes/durable")
              .then((r) => r.json())
              .then((v) => setHealth(JSON.stringify(v)))
          }
        >
          Check Durable Object
        </button>
        <output>{health}</output>
        <p>
          WebSocket, Yjs convergence, isolation and read-only enforcement: run{" "}
          <code>pnpm test:integration</code>. Supabase and LiveKit connectivity require development
          credentials.
        </p>
        <button onClick={() => setDiagram(!diagram)}>Load diagram prototype</button>
        {diagram && (
          <Suspense fallback={<p>Loading diagram tools…</p>}>
            <Diagram />
          </Suspense>
        )}
      </section>
    </main>
  );
}
