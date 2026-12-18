/**
 * Dev-only Vite plugin: receives log entries from the browser at POST /__log and prints them
 * in the terminal running `npm run dev`. Input is untrusted, so it is size-limited,
 * validated and stripped of control characters before printing.
 */
import type { Plugin, ViteDevServer } from "vite";

// Minimal event-emitter shape (avoids depending on @types/node).
interface Emitter {
  on(event: string, handler: (...args: never[]) => void): unknown;
}

const MAX_BODY_BYTES = 8 * 1024;
const LEVELS = new Set(["debug", "info", "warn", "error"]);
const COLORS: Record<string, string> = {
  debug: "\x1b[90m",
  info: "\x1b[36m",
  warn: "\x1b[33m",
  error: "\x1b[31m",
};
const RESET = "\x1b[0m";

const clean = (value: unknown, max: number) =>
  String(value ?? "")
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .slice(0, max);

function format(entry: Record<string, unknown>): { level: string; line: string } | null {
  const level = String(entry.level);
  if (!LEVELS.has(level)) return null;
  const data =
    entry.data && typeof entry.data === "object"
      ? Object.entries(entry.data as Record<string, unknown>)
          .filter(([, v]) => v !== undefined && v !== null && v !== "")
          .map(([k, v]) => `${clean(k, 40)}=${clean(v, 120)}`)
          .join(" ")
      : "";
  const label = level.toUpperCase().padEnd(5);
  const line = `${COLORS[level]}${label}${RESET} [${clean(entry.scope, 30)}] ${clean(entry.message, 300)}${data ? `  ${COLORS.debug}${data}${RESET}` : ""}`;
  return { level, line };
}

export function terminalLogger(): Plugin {
  return {
    name: "resumeiq-terminal-logger",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      const logger = server.config.logger;
      server.middlewares.use("/__log", (req, res) => {
        const stream = req as unknown as Emitter & { method?: string };
        if (stream.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = "";
        let tooLarge = false;
        stream.on("data", ((chunk: { toString(encoding: string): string }) => {
          body += chunk.toString("utf8");
          if (body.length > MAX_BODY_BYTES) tooLarge = true;
        }) as never);
        stream.on("end", () => {
          res.statusCode = 204;
          res.end();
          if (tooLarge) return;
          try {
            const formatted = format(JSON.parse(body));
            if (!formatted) return;
            const print = formatted.level === "error" ? logger.error : formatted.level === "warn" ? logger.warn : logger.info;
            print(formatted.line, { timestamp: true });
          } catch {
            logger.warn("[logger] ignored malformed log entry", { timestamp: true });
          }
        });
      });
    },
  };
}

/** Attach request logging to a Vite proxy entry (used for the Ollama proxy). */
export function logProxy(proxy: unknown, name: string) {
  const server = proxy as Emitter;
  const started = new WeakMap<object, number>();
  const stamp = () => new Date().toLocaleTimeString();
  server.on("proxyReq", ((_proxyReq: unknown, req: object) => started.set(req, Date.now())) as never);
  server.on("proxyRes", ((proxyRes: { statusCode?: number }, req: { method?: string; url?: string }) => {
    const ms = Date.now() - (started.get(req) ?? Date.now());
    const status = proxyRes.statusCode ?? 0;
    const color = status >= 400 ? COLORS.error : COLORS.debug;
    console.log(`${COLORS.debug}${stamp()}${RESET} ${color}${name.padEnd(5)}${RESET} ${req.method} ${req.url} -> ${status} (${(ms / 1000).toFixed(2)}s)`);
  }) as never);
  server.on("error", ((error: { code?: string; message?: string }, req: { method?: string; url?: string }) => {
    console.log(`${COLORS.error}${stamp()} ${name.padEnd(5)} ${req?.method} ${req?.url} failed: ${error.code ?? error.message}${RESET} (is Ollama running?)`);
  }) as never);
}
