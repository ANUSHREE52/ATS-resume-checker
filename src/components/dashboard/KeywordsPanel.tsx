import type { KeywordAnalysis, Skills } from "../../types";
import { Card, Chip, Empty } from "./Card";

const CATEGORY_LABELS: Record<keyof Skills, string> = {
  languages: "Languages",
  frameworks: "Frameworks & libraries",
  databases: "Databases",
  cloud: "Cloud & DevOps",
  aiMl: "AI / ML",
  tools: "Tools",
  other: "Other skills",
};

function ChipList({ items, tone, empty }: { items: string[]; tone?: "neutral" | "brand" | "warning"; empty: string }) {
  return items.length ? (
    <div className="flex flex-wrap gap-1.5">{items.map((i) => <Chip key={i} tone={tone}>{i}</Chip>)}</div>
  ) : (
    <Empty>{empty}</Empty>
  );
}

function Stat({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="rounded-xl border border-navy-100 p-4">
      <p className="text-xs font-medium text-navy-600">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">
        {value}
        <span className="text-sm font-medium text-navy-400"> / {total}</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-navy-100" aria-hidden>
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function KeywordsPanel({ skills, keywords }: { skills: Skills; keywords: KeywordAnalysis }) {
  const categories = (Object.keys(CATEGORY_LABELS) as (keyof Skills)[]).map((k) => ({ key: k, label: CATEGORY_LABELS[k], items: skills[k] }));
  const max = Math.max(1, ...categories.map((c) => c.items.length));
  return (
    <Card id="keywords" title="Skills & Keywords" subtitle="Skills identified by the AI model and verified against your resume text.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 text-sm font-bold">Skill coverage by category</h3>
          <ul className="space-y-2.5">
            {categories.map((c) => (
              <li key={c.key} className="grid grid-cols-[140px_1fr_28px] items-center gap-3 text-sm" title={c.items.join(", ") || "None found"}>
                <span className="truncate text-navy-800">{c.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-navy-50" aria-hidden>
                  <span className="block h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(c.items.length / max) * 100}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{c.items.length}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Stat label="Bullets with action verbs" value={keywords.bulletsWithVerbs} total={keywords.bulletCount} />
            <Stat label="Bullets with metrics" value={keywords.bulletsWithMetrics} total={keywords.bulletCount} />
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <h3 className="mb-1 text-sm font-bold">Strong keywords</h3>
            <p className="mb-2 text-xs text-navy-600">Skills backed by your experience or projects, which carry the most weight.</p>
            <ChipList items={keywords.strongKeywords} tone="brand" empty="No skills were found inside experience or project descriptions." />
          </div>
          <div>
            <h3 className="mb-1 text-sm font-bold">Listed only</h3>
            <p className="mb-2 text-xs text-navy-600">Mentioned in a skills list but not shown in context.</p>
            <ChipList items={keywords.listedOnly} empty="None. Every skill is backed by context." />
          </div>
          <div>
            <h3 className="mb-1 text-sm font-bold">Action verbs used</h3>
            <ChipList items={keywords.actionVerbs} empty="No strong action verbs identified." />
          </div>
          {(keywords.weakPhrases.length > 0 || keywords.stuffed.length > 0) && (
            <div>
              <h3 className="mb-2 text-sm font-bold">Watch out</h3>
              <ChipList
                items={[...keywords.weakPhrases.map((w) => `Weak opening: "${w}"`), ...keywords.stuffed.map((s) => `${s.term} repeated ${s.count}x`)]}
                tone="warning"
                empty=""
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
