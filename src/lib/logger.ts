/**
 * App logger. Writes to the browser console and, in development, forwards each entry to the
 * Vite dev server (`/__log`) so it appears in the terminal running `npm run dev`.
 * Never log resume text, names, e-mails or other personal data, only metadata.
 */

type Level = "debug" | "info" | "warn" | "error";
type Data = Record<string, string | number | boolean | null | undefined>;

const CONSOLE: Record<Level, (...args: unknown[]) => void> = {
  debug: console.debug,
  info: console.info,
  warn: console.warn,
  error: console.error,
};

function emit(level: Level, scope: string, message: string, data?: Data) {
  CONSOLE[level](`[${scope}] ${message}`, data ?? "");
  if (!import.meta.env.DEV) return;
  void fetch("/__log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level, scope, message, data }),
    keepalive: true,
  }).catch(() => {
    // Terminal forwarding is best-effort; the entry is already in the browser console.
  });
}

export function createLogger(scope: string) {
  return {
    debug: (message: string, data?: Data) => emit("debug", scope, message, data),
    info: (message: string, data?: Data) => emit("info", scope, message, data),
    warn: (message: string, data?: Data) => emit("warn", scope, message, data),
    error: (message: string, data?: Data) => emit("error", scope, message, data),
  };
}

/** Milliseconds -> "1.23s". */
export const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
