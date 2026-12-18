/** Keyword Analysis Agent: the LLM identifies action verbs; counting and checks are deterministic. */
import type { KeywordAnalysis, ParsedResume } from "../../types";
import { strList, wrapUntrusted } from "../ollama";
import { appearsIn, countOccurrences, dedupe, hasMetric, sectionText, type Sections } from "../text";
import type { LLMGateway } from "./llmGateway";

// A term repeated far beyond natural usage is treated as keyword stuffing.
const STUFFING_MIN = 5;
const STUFFING_HARD = 8;
const STUFFING_DENSITY = 0.02;

export const resumeBullets = (r: ParsedResume) => [
  ...r.experience.flatMap((e) => [...e.bullets, ...e.achievements]),
  ...r.projects.flatMap((p) => p.bullets),
];

const firstWord = (line: string) => line.trim().match(/^[A-Za-z][A-Za-z'-]*/)?.[0].toLowerCase() ?? "";

async function actionVerbs(bullets: string[], llm: LLMGateway) {
  if (!bullets.length) return { verbs: [] as string[], weak: [] as string[] };
  const ai = await llm.ask(
    "action verbs",
    "The text below contains bullet points from a resume. List the strong action verbs that begin bullet points " +
      "(single words) and any weak or passive openings (e.g. vague phrases that do not show impact).\n\n" +
      `${wrapUntrusted(bullets.map((b) => `- ${b}`).join("\n"), 1800)}\n\n` +
      'Answer with JSON exactly like: {"strong_action_verbs": [], "weak_phrases": []}',
    (v) => ({ verbs: strList(v.strong_action_verbs), weak: strList(v.weak_phrases) }),
    300,
  );
  if (!ai) return null;
  // Small models often echo whole bullets: keep the leading words, verified against real bullet openings.
  const lowered = bullets.map((b) => b.toLowerCase());
  const weak = dedupe(
    ai.weak.map((p) => p.split(/\s+/).slice(0, 3).join(" ")).filter((p) => p && lowered.some((b) => b.startsWith(p.toLowerCase()))),
  );
  const weakOpeners = new Set(weak.map(firstWord));
  const openings = new Set(bullets.map(firstWord));
  const verbs = dedupe(
    ai.verbs.map(firstWord).filter((w) => w && openings.has(w) && !weakOpeners.has(w)).map((w) => w[0].toUpperCase() + w.slice(1)),
  );
  return { verbs, weak };
}

export async function analyzeKeywords(text: string, sections: Sections, resume: ParsedResume, llm: LLMGateway): Promise<KeywordAnalysis> {
  const skills = dedupe(Object.values(resume.skills).flat());
  const context = sectionText(sections, "experience", "projects");
  const bullets = resumeBullets(resume);

  const language = await actionVerbs(bullets, llm);
  const verbSet = new Set((language?.verbs ?? []).map((v) => v.toLowerCase()));
  const bulletsWithVerbs = language
    ? bullets.filter((b) => verbSet.has(firstWord(b))).length
    : // Without AI, count bullets opening with a capitalised past-tense verb (a format signal).
      bullets.filter((b) => /^[A-Z][a-z]+ed\b/.test(b)).length;

  const words = Math.max(1, text.split(/\s+/).length);
  const stuffed = skills
    .map((term) => ({ term, count: countOccurrences(term, text) }))
    .filter(({ count }) => count >= STUFFING_HARD || (count >= STUFFING_MIN && count / words >= STUFFING_DENSITY));

  return {
    strongKeywords: skills.filter((s) => context && appearsIn(s, context)),
    listedOnly: skills.filter((s) => !(context && appearsIn(s, context))),
    actionVerbs: language?.verbs ?? [],
    weakPhrases: language?.weak ?? [],
    stuffed,
    bulletCount: bullets.length,
    bulletsWithVerbs,
    bulletsWithMetrics: bullets.filter(hasMetric).length,
  };
}
