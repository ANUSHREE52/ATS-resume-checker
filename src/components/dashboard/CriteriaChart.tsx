import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Criterion } from "../../types";

interface Row {
  name: string;
  percent: number;
  label: string;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-navy-100 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-navy-900">{row.name}</p>
      <p className="mt-0.5 text-navy-600">
        {row.label} points · {row.percent}%
      </p>
    </div>
  );
}

/** Each criterion as % of its own maximum, so differently weighted criteria are comparable. */
export function CriteriaChart({ criteria }: { criteria: Criterion[] }) {
  const data: Row[] = criteria.map((c) => ({
    name: c.name,
    percent: Math.round((c.score / c.max) * 100),
    label: `${c.score}/${c.max}`,
  }));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 8 }} barCategoryGap={10}>
          <CartesianGrid horizontal={false} stroke="#e6e9f2" />
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "#4a5578" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12, fill: "#1b2a55" }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "#f2f1fe" }} />
          <Bar dataKey="percent" fill="#5b4fe0" radius={[0, 4, 4, 0]} background={{ fill: "#f5f6fa", radius: 4 }} maxBarSize={22}>
            <LabelList dataKey="label" position="right" style={{ fontSize: 12, fill: "#1b2a55", fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
