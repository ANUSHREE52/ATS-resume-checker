/** Recommendation Agent: prioritised suggestions from scoring findings + a short AI assessment. */
import type { Band, Criterion, Suggestion } from "../../types";
import { str } from "../ollama";
import type { LLMGateway } from "./llmGateway";
import type { Finding } from "./scoringAgent";

const CRITICAL_POINTS = 3;
const MEDIUM_POINTS = 1;

export function buildSuggestions(findings: Finding[]): Suggestion[] {
  return [...findings]
    .sort((a, b) => b.pointsLost - a.pointsLost)
    .map((f) => ({
      priority: f.pointsLost >= CRITICAL_POINTS ? "critical" : f.pointsLost >= MEDIUM_POINTS ? "medium" : "optional",
      area: f.area,
      issue: f.issue,
      why: f.why,
      fix: f.fix,
    }));
}

/** Drop a trailing sentence fragment (output cut off by the token limit). */
function completeSentences(text: string): string | null {
  const t = text.trim();
  if (/[.!?]$/.test(t)) return t;
  const cut = Math.max(t.lastIndexOf(". "), t.lastIndexOf("! "), t.lastIndexOf("? "));
  return cut > 0 ? t.slice(0, cut + 1) : null;
}

export async function writeAssessment(score: number, band: Band, criteria: Criterion[], llm: LLMGateway): Promise<string> {
  const ranked = [...criteria].sort((a, b) => a.score / a.max - b.score / b.max);
  const weakest = ranked.slice(0, 2).map((c) => c.name);
  const strongest = ranked.slice(-2).reverse().map((c) => c.name);
  // The prompt contains only computed results, never resume text.
  const ai = await llm.ask(
    "overall assessment",
    `A resume received an ATS compatibility score of ${Math.round(score)}/100 (${band}).\n` +
      `Strongest areas: ${strongest.join(", ")}. Weakest areas: ${weakest.join(", ")}.\n` +
      "Write a short, encouraging, professional 2-3 sentence assessment for the candidate. Do not mention any other score.\n\n" +
      'Answer with JSON exactly like: {"assessment": "..."}',
    (v) => {
      const text = str(v.assessment, 700);
      return text && text.length >= 20 ? text : null;
    },
    260,
  );
  const text = ai ? completeSentences(ai) : null;
  // Reject an assessment that quotes a different number than the computed score.
  const numbers = (text?.match(/\b\d{1,3}\b/g) ?? []).map(Number);
  if (text && numbers.every((n) => n === Math.round(score) || n === 100)) return text;
  return (
    `Your resume scored ${score}/100 for ATS compatibility (${band}). Its strongest areas are ${strongest.join(" and ")}. ` +
    `Focus next on ${weakest.join(" and ")} to improve how applicant tracking systems read and rank it.`
  );
}
