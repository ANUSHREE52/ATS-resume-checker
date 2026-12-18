/** Resume Validation Agent: rule-based signals + LLM classification, combined. */
import type { ValidationResult } from "../../types";
import { AppError } from "../errors";
import type { ExtractedDocument } from "../extract";
import { str, wrapUntrusted } from "../ollama";
import { DATE_RANGE_RE, YEAR_RE, findEmails, findPhone, isBullet, type Sections } from "../text";
import { createLogger } from "../logger";
import type { LLMGateway } from "./llmGateway";

const log = createLogger("validate");
const MIN_WORDS = 40;
const STRONG = 0.6;
const WEAK = 0.2;
type Label = "VALID_RESUME" | "NOT_A_RESUME" | "INSUFFICIENT_CONTENT";
interface Classification {
  label: Label;
  confidence: number;
  explanation: string;
}

function isWordLike(token: string): boolean {
  const word = token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  if (!word || !/^\p{L}+$/u.test(word) || word.length > 25) return false;
  // Vowel check only for Latin script; other scripts count as words.
  return !/^[A-Za-z]+$/.test(word) || word.length <= 3 || /[aeiouy]/i.test(word);
}

function textQuality(text: string) {
  const tokens = text.split(/\s+/).filter(Boolean);
  const chars = text.replace(/\s/g, "");
  const urls = tokens.filter((t) => /^(https?:\/\/|www\.)/i.test(t)).length;
  return {
    wordLike: tokens.filter(isWordLike).length / Math.max(1, tokens.length),
    alpha: (chars.match(/\p{L}/gu) ?? []).length / Math.max(1, chars.length),
    urls: urls / Math.max(1, tokens.length),
  };
}

function ruleScore(doc: ExtractedDocument, sections: Sections): number {
  const found = Object.keys(sections.sections).length;
  const contact = findEmails(doc.text).length > 0 || findPhone(doc.text) !== null;
  const dates = DATE_RANGE_RE.test(doc.text) || (doc.text.match(YEAR_RE) ?? []).length >= 2;
  const bullets = doc.text.split("\n").filter(isBullet).length >= 3;
  const goodLength = doc.wordCount >= 150 && doc.wordCount <= 2500;
  let score = 0.4 * Math.min(1, found / 3) + 0.2 * +contact + 0.2 * +dates + 0.1 * +bullets + 0.1 * +goodLength;
  if (textQuality(doc.text).urls > 0.3) score *= 0.5;
  return Math.round(score * 100) / 100;
}

const prompt = (text: string) =>
  "Classify the document below. Is it a person's resume or CV?\n" +
  "Use label VALID_RESUME if it describes one person's skills, education or work history, even with unusual headings. " +
  "Use NOT_A_RESUME for anything else (articles, invoices, letters, code, random text). " +
  "Use INSUFFICIENT_CONTENT if it looks like a resume but has almost no information.\n\n" +
  `${wrapUntrusted(text, 2500)}\n\n` +
  'Answer with JSON exactly like: {"label": "VALID_RESUME", "confidence": 0.9, "explanation": "one short sentence"}';

function parseClassification(v: Record<string, unknown>): Classification | null {
  const label = String(v.label ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!["VALID_RESUME", "NOT_A_RESUME", "INSUFFICIENT_CONTENT"].includes(label)) return null;
  let confidence = Number(v.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  if (confidence > 1) confidence /= 100;
  return { label: label as Label, confidence: Math.min(1, Math.max(0, confidence)), explanation: str(v.explanation) ?? "" };
}

function decide(rule: number, ai: Classification | null): Classification {
  if (rule >= STRONG) {
    // Strong structure wins over a small model's disagreement.
    return { label: "VALID_RESUME", confidence: Math.max(rule, ai?.label === "VALID_RESUME" ? ai.confidence : 0), explanation: "Clear resume structure detected." };
  }
  if (!ai) {
    return rule >= 0.35
      ? { label: "VALID_RESUME", confidence: rule, explanation: "Resume structure detected (AI check unavailable)." }
      : { label: "NOT_A_RESUME", confidence: 1 - rule, explanation: "Too few resume characteristics found." };
  }
  if (rule < WEAK) {
    // Very weak structure: only a confident AI verdict lets it through.
    if (ai.label === "VALID_RESUME" && ai.confidence >= 0.8) return ai;
    return { label: ai.label === "VALID_RESUME" ? "NOT_A_RESUME" : ai.label, confidence: Math.max(ai.confidence, 1 - rule), explanation: ai.explanation };
  }
  return ai;
}

export async function validateResume(doc: ExtractedDocument, sections: Sections, llm: LLMGateway): Promise<ValidationResult> {
  if (doc.wordCount < MIN_WORDS) {
    throw new AppError("INSUFFICIENT_CONTENT", `The document only has ${doc.wordCount} words, which is too little to analyse as a resume.`, "Upload your complete resume.");
  }
  const quality = textQuality(doc.text);
  log.debug("text quality", { wordLike: quality.wordLike.toFixed(2), alpha: quality.alpha.toFixed(2), urls: quality.urls.toFixed(2) });
  if (quality.wordLike < 0.45 || quality.alpha < 0.55) {
    throw new AppError("UNREADABLE_TEXT", "The document text is unreadable (random characters or broken encoding).", "Re-export the resume from your editor and try again.");
  }
  const rule = ruleScore(doc, sections);
  const ai = await llm.ask("resume check", prompt(doc.text), parseClassification, 150);
  const result = decide(rule, ai);
  log.info("resume check decided", {
    ruleScore: rule,
    aiLabel: ai?.label ?? "unavailable",
    aiConfidence: ai?.confidence,
    decision: result.label,
  });
  if (result.label === "NOT_A_RESUME") {
    throw new AppError("NOT_A_RESUME", "This document does not appear to be a resume.", result.explanation || "Please upload your resume or CV.");
  }
  if (result.label === "INSUFFICIENT_CONTENT") {
    throw new AppError("INSUFFICIENT_CONTENT", "This looks like a resume but has too little information to score.", result.explanation || undefined);
  }
  return { confidence: Math.round(result.confidence * 100) / 100, explanation: result.explanation, aiUsed: ai !== null };
}
