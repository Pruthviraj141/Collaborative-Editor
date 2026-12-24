import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
const Diagnostics = import.meta.env.DEV ? lazy(() => import("./Diagnostics")) : null;
import Workspace from "./features/workspace/Workspace";
function App() {
  if (Diagnostics && location.pathname === "/__diagnostics")
    return (
      <Suspense fallback={<p>Loading development tools…</p>}>
        <Diagnostics />
      </Suspense>
    );
  return <Workspace />;
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
