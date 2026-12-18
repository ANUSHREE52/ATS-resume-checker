import type { Band } from "../types";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatMonths(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} yr${years > 1 ? "s" : ""}`, rest && `${rest} mo`].filter(Boolean).join(" ") || "< 1 mo";
}

/** Band colours are status colours: always shown together with an icon and the band label. */
export const BAND_STYLE: Record<Band, { text: string; bg: string; ring: string }> = {
  Excellent: { text: "text-good", bg: "bg-green-50", ring: "ring-green-200" },
  Good: { text: "text-good", bg: "bg-green-50", ring: "ring-green-200" },
  "Needs Improvement": { text: "text-warning", bg: "bg-amber-50", ring: "ring-amber-200" },
  Poor: { text: "text-critical", bg: "bg-red-50", ring: "ring-red-200" },
};
