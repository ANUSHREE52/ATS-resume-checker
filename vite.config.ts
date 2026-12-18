import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { logProxy, terminalLogger } from "./dev/terminalLogger";

// The browser talks to Ollama through this same-origin proxy, so no backend and no
// CORS configuration are needed. Override the target with VITE_OLLAMA_URL.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const target = env.VITE_OLLAMA_URL || "http://localhost:11434";
  const proxy = {
    "/ollama": {
      target,
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/ollama/, ""),
      configure: (proxyServer: unknown) => logProxy(proxyServer, "ollama"),
    },
  };
  return {
    plugins: [react(), tailwindcss(), terminalLogger()],
    server: { port: 5173, host: "localhost", proxy },
    preview: { port: 4173, host: "localhost", proxy },
  };
});
