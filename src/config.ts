/** Runtime configuration. Override with VITE_* variables in a local, uncommitted env file. */
export const config = {
  ollamaBase: "/ollama", // proxied to the local Ollama server by Vite
  model: import.meta.env.VITE_OLLAMA_MODEL || "phi",
  timeoutMs: Number(import.meta.env.VITE_OLLAMA_TIMEOUT_MS) || 120_000,
  maxRetries: 2,
  maxUploadMb: 10,
  // ATS score bands (inclusive lower bounds).
  bands: { excellent: 85, good: 70, needsImprovement: 50 },
};
