import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import type { Band } from "../../types";
import { BAND_STYLE } from "../../utils/format";

const BAND_ICON = { Excellent: CheckCircle2, Good: CheckCircle2, "Needs Improvement": AlertTriangle, Poor: XCircle };

export function ScoreGauge({ score, band }: { score: number; band: Band }) {
  const style = BAND_STYLE[band];
  const Icon = BAND_ICON[band];
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-52 w-52" role="img" aria-label={`ATS score ${score} out of 100, ${band}`}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart data={[{ value: score }]} innerRadius="78%" outerRadius="100%" startAngle={225} endAngle={-45} barSize={16}>
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
            <RadialBar dataKey="value" cornerRadius={8} fill="#5b4fe0" background={{ fill: "#e6e9f2" }} isAnimationActive />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-5xl font-extrabold tabular-nums tracking-tight text-navy-950">{Math.round(score)}</span>
          <span className="text-sm font-medium text-navy-600">out of 100</span>
        </div>
      </div>
      <span className={`-mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ${style.bg} ${style.text} ${style.ring}`}>
        <Icon className="h-4 w-4" aria-hidden />
        {band}
      </span>
    </div>
  );
}
