/**
 * Per-analysis wrapper around Ollama. A failed AI step never crashes the analysis: the caller
 * gets null and falls back to rule-based results, and a warning is shown to the user.
 * Connection loss, a missing model or a timeout disables AI for the remaining steps.
 */
import { AppError } from "../errors";
import { createLogger, seconds } from "../logger";
import { generateJson } from "../ollama";

const log = createLogger("llm");
const FATAL = new Set(["OLLAMA_UNAVAILABLE", "MODEL_NOT_FOUND", "LLM_TIMEOUT"]);

export class LLMGateway {
  disabledReason: string | null = null;
  warnings: string[] = [];
  successfulCalls = 0;

  get available() {
    return this.disabledReason === null;
  }

  async ask<T>(stage: string, prompt: string, parse: (v: Record<string, unknown>) => T | null, maxTokens = 400): Promise<T | null> {
    if (this.disabledReason) {
      log.debug(`skipped "${stage}" (AI disabled for this analysis)`);
      return null;
    }
    const started = performance.now();
    log.debug(`calling model for "${stage}"`, { promptChars: prompt.length, maxTokens });
    try {
      const result = await generateJson(prompt, parse, maxTokens);
      this.successfulCalls++;
      log.info(`"${stage}" ok`, { took: seconds(performance.now() - started) });
      return result;
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError("UNKNOWN", "Unexpected AI error.");
      const took = seconds(performance.now() - started);
      if (FATAL.has(appError.code)) {
        this.disabledReason = appError.message;
        this.warnings.push(`AI analysis stopped at "${stage}": ${appError.message} Remaining steps used rule-based analysis.`);
        log.error(`"${stage}" failed, AI disabled for remaining steps`, { code: appError.code, took });
      } else {
        this.warnings.push(`AI output for "${stage}" was invalid; rule-based results were used instead.`);
        log.warn(`"${stage}" returned invalid output, using rule-based fallback`, { code: appError.code, took });
      }
      return null;
    }
  }
}
