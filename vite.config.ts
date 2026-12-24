import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
export default defineConfig({
  plugins: [react(), tailwind(), cloudflare()],
  resolve: { dedupe: ["react", "react-dom"] },
  optimizeDeps: {
    include: ["react", "react-dom/client", "@xyflow/react", "@hocuspocus/provider", "yjs"]
  },
  server: { host: true, port: 5173, strictPort: true, allowedHosts: true }
});
