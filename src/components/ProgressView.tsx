import { Check, FileText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { STAGES } from "../lib/agents/orchestrator";
import type { StageId } from "../types";

interface Props {
  fileName: string;
  stage: StageId;
}

export function ProgressView({ fileName, stage }: Props) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const current = STAGES.findIndex((s) => s.id === stage);

  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div className="animate-fade-up rounded-2xl border border-navy-100 bg-white p-8 shadow-[0_8px_30px_-12px_rgba(15,27,61,0.18)]">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-100 text-brand-600">
            <FileText className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm text-navy-600">Analysing</p>
            <p className="truncate font-semibold">{fileName}</p>
          </div>
          <span className="ml-auto font-mono text-sm tabular-nums text-navy-600" aria-label={`${elapsed} seconds elapsed`}>
            {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
          </span>
        </div>

        <ol className="mt-8 space-y-4" aria-live="polite">
          {STAGES.map((s, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={s.id} className="flex items-center gap-3">
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
                    done ? "border-brand-600 bg-brand-600 text-white" : active ? "border-brand-600 bg-brand-50 text-brand-700" : "border-navy-100 text-navy-400"
                  }`}
                >
                  {done ? <Check className="h-4 w-4" aria-hidden /> : active ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : i + 1}
                </span>
                <span className={`text-sm ${active ? "font-semibold text-navy-900" : done ? "text-navy-800" : "text-navy-400"}`}>
                  {s.label}
                  {done && <span className="sr-only"> (done)</span>}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-navy-100">
          <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${((current + 0.5) / STAGES.length) * 100}%` }} />
        </div>
        <p className="mt-4 text-center text-xs text-navy-600">
          Local AI models run on your CPU/GPU, so this can take a minute or two.
        </p>
      </div>
    </main>
  );
}
