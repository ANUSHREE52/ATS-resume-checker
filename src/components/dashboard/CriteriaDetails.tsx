import { CheckCircle2, ChevronDown, CircleAlert } from "lucide-react";
import type { Criterion } from "../../types";

export function CriteriaDetails({ criteria }: { criteria: Criterion[] }) {
  return (
    <div className="divide-y divide-navy-100">
      {criteria.map((c) => {
        const pct = Math.round((c.score / c.max) * 100);
        return (
          <details key={c.key} className="group py-3">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-brand-600">
              <span className="flex-1 text-sm font-semibold text-navy-900">{c.name}</span>
              <span className="text-sm tabular-nums text-navy-600">
                <span className="font-semibold text-navy-900">{c.score}</span> / {c.max}
              </span>
              <span className="hidden w-24 sm:block" aria-hidden>
                <span className="block h-1.5 overflow-hidden rounded-full bg-navy-100">
                  <span className="block h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                </span>
              </span>
              <ChevronDown className="h-4 w-4 text-navy-400 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="mt-3 grid gap-4 pb-1 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Evidence found</p>
                {c.evidence.length ? (
                  <ul className="space-y-1.5">
                    {c.evidence.map((e) => (
                      <li key={e} className="flex gap-2 text-sm text-navy-800">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden /> {e}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-navy-600">No supporting evidence found.</p>
                )}
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-400">Missing or weak</p>
                {c.issues.length ? (
                  <ul className="space-y-1.5">
                    {c.issues.map((e) => (
                      <li key={e} className="flex gap-2 text-sm text-navy-800">
                        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden /> {e}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-navy-600">Nothing missing. Full marks.</p>
                )}
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}
