import { Cpu, RefreshCw, Sparkles } from "lucide-react";
import { config } from "../config";
import type { OllamaStatus } from "../lib/ollama";

interface Props {
  status: OllamaStatus | null;
  checking: boolean;
  onRefresh: () => void;
  onHome: () => void;
}

const STATUS_STYLE = {
  ready: { dot: "bg-good", label: "AI ready" },
  offline: { dot: "bg-critical", label: "Ollama offline" },
  "missing-model": { dot: "bg-warning", label: "Model missing" },
} as const;

export function Header({ status, checking, onRefresh, onHome }: Props) {
  const style = status ? STATUS_STYLE[status.state] : null;
  return (
    <header className="no-print sticky top-0 z-20 border-b border-navy-100 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <button onClick={onHome} className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-navy-900 to-brand-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight">
            Resume<span className="text-brand-600">IQ</span>
          </span>
        </button>

        <div className="flex items-center gap-2" title={status?.message}>
          <span className="hidden items-center gap-1.5 rounded-full border border-navy-100 bg-white px-3 py-1.5 text-xs font-medium text-navy-600 sm:flex">
            <Cpu className="h-3.5 w-3.5" aria-hidden />
            {config.model}
          </span>
          <span className="flex items-center gap-2 rounded-full border border-navy-100 bg-white px-3 py-1.5 text-xs font-medium text-navy-800">
            <span className={`h-2 w-2 rounded-full ${style?.dot ?? "bg-navy-400"} ${checking ? "animate-pulse" : ""}`} aria-hidden />
            {style?.label ?? "Checking AI…"}
          </span>
          <button
            onClick={onRefresh}
            className="rounded-full p-2 text-navy-600 hover:bg-navy-50 hover:text-navy-900"
            aria-label="Re-check Ollama status"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
