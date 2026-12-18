import { AlertOctagon, AlertTriangle, Lightbulb } from "lucide-react";
import type { Suggestion } from "../../types";
import { Card, Empty } from "./Card";

const GROUPS = [
  { priority: "critical", title: "Critical issues", icon: AlertOctagon, color: "text-critical", bg: "bg-red-50" },
  { priority: "medium", title: "Medium priority", icon: AlertTriangle, color: "text-warning", bg: "bg-amber-50" },
  { priority: "optional", title: "Optional enhancements", icon: Lightbulb, color: "text-brand-600", bg: "bg-brand-50" },
] as const;

export function Recommendations({ suggestions }: { suggestions: Suggestion[] }) {
  return (
    <Card id="recommendations" title="Recommendations" subtitle="Prioritised by how many ATS points each issue costs you.">
      {suggestions.length === 0 ? (
        <Empty>No issues found. Your resume meets every check.</Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {GROUPS.map(({ priority, title, icon: Icon, color, bg }) => {
            const items = suggestions.filter((s) => s.priority === priority);
            return (
              <div key={priority}>
                <h3 className={`mb-3 flex items-center gap-2 text-sm font-bold ${color}`}>
                  <span className={`grid h-7 w-7 place-items-center rounded-lg ${bg}`}>
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  {title}
                  <span className="ml-auto rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-600">{items.length}</span>
                </h3>
                {items.length ? (
                  <ul className="space-y-3">
                    {items.map((s) => (
                      <li key={s.issue} className="rounded-xl border border-navy-100 p-4">
                        <p className="text-xs font-medium text-navy-400">{s.area}</p>
                        <p className="mt-1 text-sm font-semibold text-navy-900">{s.issue}</p>
                        <p className="mt-1.5 text-xs text-navy-600">
                          <span className="font-semibold text-navy-800">Why it matters: </span>
                          {s.why}
                        </p>
                        <p className="mt-2 rounded-lg bg-navy-50 px-3 py-2 text-xs text-navy-800">
                          <span className="font-semibold">Fix: </span>
                          {s.fix}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Nothing here.</Empty>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
