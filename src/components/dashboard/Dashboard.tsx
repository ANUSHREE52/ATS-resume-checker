import { BarChart3, FileText, Gauge, Info, Lightbulb, Printer, Tags, Upload } from "lucide-react";
import type { AnalysisResult } from "../../types";
import { Card } from "./Card";
import { CriteriaChart } from "./CriteriaChart";
import { CriteriaDetails } from "./CriteriaDetails";
import { KeywordsPanel } from "./KeywordsPanel";
import { Recommendations } from "./Recommendations";
import { ResumeOverview } from "./ResumeOverview";
import { ScoreGauge } from "./ScoreGauge";

const NAV = [
  { id: "overview", label: "Overview", icon: Gauge },
  { id: "criteria", label: "ATS Score", icon: BarChart3 },
  { id: "resume", label: "Resume Analysis", icon: FileText },
  { id: "keywords", label: "Skills & Keywords", icon: Tags },
  { id: "recommendations", label: "Recommendations", icon: Lightbulb },
];

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-navy-50 px-4 py-3">
      <p className="text-xs font-medium text-navy-600">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-navy-950">{value}</p>
    </div>
  );
}

export function Dashboard({ result, onNew }: { result: AnalysisResult; onNew: () => void }) {
  const skillCount = Object.values(result.resume.skills).flat().length;
  const critical = result.suggestions.filter((s) => s.priority === "critical").length;
  return (
    <div className="mx-auto flex max-w-7xl gap-6 px-4 py-8 sm:px-6">
      <aside className="no-print sticky top-24 hidden h-fit w-56 shrink-0 lg:block">
        <nav aria-label="Dashboard sections" className="rounded-2xl border border-navy-100 bg-white p-2">
          {NAV.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-600 hover:bg-brand-50 hover:text-brand-700">
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </a>
          ))}
        </nav>
        <button onClick={onNew} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">
          <Upload className="h-4 w-4" aria-hidden /> Analyze another
        </button>
      </aside>

      <main className="min-w-0 flex-1 space-y-6">
        {result.warnings.length > 0 && (
          <div role="status" className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="font-semibold text-navy-900">Some AI steps fell back to rule-based analysis</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-navy-600">
                {result.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          </div>
        )}

        <Card
          id="overview"
          title="ATS Overview"
          subtitle={`${result.fileName} · analysed in ${result.durationSeconds}s with ${result.model}`}
          action={
            <div className="no-print flex gap-2">
              <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg border border-navy-100 px-3 py-2 text-xs font-semibold text-navy-800 hover:bg-navy-50">
                <Printer className="h-4 w-4" aria-hidden /> Save as PDF
              </button>
              <button onClick={onNew} className="flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800 lg:hidden">
                <Upload className="h-4 w-4" aria-hidden /> New
              </button>
            </div>
          }
        >
          <div className="grid items-center gap-8 md:grid-cols-[auto_1fr]">
            <ScoreGauge score={result.score} band={result.band} />
            <div>
              <h3 className="text-sm font-bold text-navy-900">Assessment</h3>
              <p className="mt-2 leading-relaxed text-navy-800">{result.assessment}</p>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label="Skills found" value={skillCount} />
                <StatTile label="Roles" value={result.resume.experience.length} />
                <StatTile label="Words" value={result.wordCount} />
                <StatTile label="Critical issues" value={critical} />
              </div>
              <p className="mt-4 text-xs text-navy-600">
                This score measures how well applicant tracking systems can read and rank the resume. It is not a judgement of your
                ability or your fit for a specific job.
              </p>
            </div>
          </div>
        </Card>

        <Card id="criteria" title="Score by Criteria" subtitle="Each bar shows the share of that criterion's maximum points earned. Hover for points.">
          <CriteriaChart criteria={result.criteria} />
          <div className="mt-4">
            <CriteriaDetails criteria={result.criteria} />
          </div>
        </Card>

        <ResumeOverview resume={result.resume} />
        <KeywordsPanel skills={result.resume.skills} keywords={result.keywords} />
        <Recommendations suggestions={result.suggestions} />
      </main>
    </div>
  );
}
