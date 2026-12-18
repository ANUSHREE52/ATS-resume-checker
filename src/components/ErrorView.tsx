import { FileWarning, RotateCcw, ServerCrash, Upload } from "lucide-react";
import { AppError, ERROR_TITLES } from "../lib/errors";

interface Props {
  error: AppError;
  canRetry: boolean;
  onRetry: () => void;
  onNewFile: () => void;
}

const AI_ERRORS = new Set(["OLLAMA_UNAVAILABLE", "MODEL_NOT_FOUND", "LLM_TIMEOUT", "LLM_INVALID_OUTPUT", "UNKNOWN"]);

export function ErrorView({ error, canRetry, onRetry, onNewFile }: Props) {
  const isAiError = AI_ERRORS.has(error.code);
  const Icon = isAiError ? ServerCrash : FileWarning;
  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div role="alert" className="animate-fade-up rounded-2xl border border-navy-100 bg-white p-8 text-center shadow-[0_8px_30px_-12px_rgba(15,27,61,0.18)]">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-critical">
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        <h2 className="mt-5 text-xl font-bold">{ERROR_TITLES[error.code]}</h2>
        <p className="mt-2 text-navy-800">{error.message}</p>
        {error.hint && <p className="mt-3 rounded-lg bg-navy-50 px-4 py-3 text-sm text-navy-600">{error.hint}</p>}
        <p className="mt-3 font-mono text-[11px] uppercase tracking-wide text-navy-400">Error code: {error.code}</p>

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          {canRetry && isAiError && (
            <button onClick={onRetry} className="flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 font-semibold text-white hover:bg-navy-800">
              <RotateCcw className="h-4 w-4" aria-hidden /> Try again
            </button>
          )}
          <button
            onClick={onNewFile}
            className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold ${
              canRetry && isAiError ? "border border-navy-100 text-navy-900 hover:bg-navy-50" : "bg-navy-900 text-white hover:bg-navy-800"
            }`}
          >
            <Upload className="h-4 w-4" aria-hidden /> Upload a different file
          </button>
        </div>
      </div>
    </main>
  );
}
