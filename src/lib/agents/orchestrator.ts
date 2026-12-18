/** Orchestrator: runs the agents in order, reports progress to the UI and logs each stage. */
import { config } from "../../config";
import type { AnalysisResult, Stage, StageId } from "../../types";
import { AppError } from "../errors";
import { extractDocument } from "../extract";
import { createLogger, seconds } from "../logger";
import { ensureOllamaReady } from "../ollama";
import { splitSections } from "../text";
import { analyzeKeywords } from "./keywordAgent";
import { LLMGateway } from "./llmGateway";
import { parseResume } from "./parsingAgent";
import { buildSuggestions, writeAssessment } from "./recommendationAgent";
import { scoreResume } from "./scoringAgent";
import { validateResume } from "./validationAgent";

const log = createLogger("analysis");

export const STAGES: Stage[] = [
  { id: "extract", label: "Reading document" },
  { id: "validate", label: "Checking it's a resume" },
  { id: "parse", label: "Extracting resume details" },
  { id: "keywords", label: "Analysing keywords" },
  { id: "score", label: "Calculating ATS score" },
  { id: "recommend", label: "Writing recommendations" },
];

export async function analyzeResume(file: File, onStage: (stage: StageId) => void): Promise<AnalysisResult> {
  const started = performance.now();
  let current: StageId | null = null;
  let stageStarted = started;

  const enter = (id: StageId) => {
    if (current) log.debug(`stage "${current}" done`, { took: seconds(performance.now() - stageStarted) });
    current = id;
    stageStarted = performance.now();
    log.info(`stage "${id}" started`);
    onStage(id);
  };

  // The file name is not logged: it often contains the candidate's name.
  log.info("analysis started", {
    type: file.name.split(".").pop()?.toLowerCase(),
    sizeKb: Math.round(file.size / 1024),
    model: config.model,
  });

  try {
    enter("extract");
    const doc = await extractDocument(file);
    const sections = splitSections(doc.text);
    log.info("document extracted", {
      type: doc.type,
      pages: doc.pageCount,
      words: doc.wordCount,
      sections: Object.keys(sections.sections).join(",") || "none",
    });
    await ensureOllamaReady(); // fail fast with setup instructions if Ollama/model is missing
    const llm = new LLMGateway();

    enter("validate");
    const validation = await validateResume(doc, sections, llm);

    enter("parse");
    const resume = await parseResume(doc.text, sections, llm);
    log.info("resume parsed", {
      roles: resume.experience.length,
      education: resume.education.length,
      skills: Object.values(resume.skills).flat().length,
      projects: resume.projects.length,
      certifications: resume.certifications.length,
      hasName: !!resume.personal.fullName,
      hasEmail: !!resume.personal.email,
      hasPhone: !!resume.personal.phone,
    });

    enter("keywords");
    const keywords = await analyzeKeywords(doc.text, sections, resume, llm);
    log.info("keywords analysed", {
      strong: keywords.strongKeywords.length,
      listedOnly: keywords.listedOnly.length,
      bullets: keywords.bulletCount,
      withVerbs: keywords.bulletsWithVerbs,
      withMetrics: keywords.bulletsWithMetrics,
      stuffed: keywords.stuffed.length,
    });

    enter("score");
    const { criteria, findings, score, band } = scoreResume({ resume, keywords, wordCount: doc.wordCount, pageCount: doc.pageCount });
    log.info("score calculated", { score, band, ...Object.fromEntries(criteria.map((c) => [c.key, `${c.score}/${c.max}`])) });

    enter("recommend");
    const assessment = await writeAssessment(score, band, criteria, llm);
    log.debug(`stage "${current}" done`, { took: seconds(performance.now() - stageStarted) });

    const warnings = [...llm.warnings];
    if (llm.successfulCalls === 0) warnings.push("The AI model produced no usable output, so results are based on rule-based analysis only.");
    const total = performance.now() - started;
    log.info("analysis complete", {
      score,
      band,
      suggestions: findings.length,
      llmCalls: llm.successfulCalls,
      aiFallbacks: llm.warnings.length,
      total: seconds(total),
    });

    return {
      fileName: file.name,
      wordCount: doc.wordCount,
      pageCount: doc.pageCount,
      model: config.model,
      validation,
      resume,
      keywords,
      criteria,
      score,
      band,
      assessment,
      suggestions: buildSuggestions(findings),
      warnings,
      durationSeconds: Math.round(total / 1000),
    };
  } catch (error) {
    // Expected failures (bad file, not a resume, Ollama down) are warnings; anything else is an error.
    const expected = error instanceof AppError && error.code !== "UNKNOWN";
    const data = {
      code: error instanceof AppError ? error.code : "UNKNOWN",
      reason: expected ? (error as AppError).message : (error as Error)?.message,
      after: seconds(performance.now() - started),
    };
    log[expected ? "warn" : "error"](`analysis stopped at stage "${current}"`, data);
    throw error;
  }
}
