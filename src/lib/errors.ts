export type ErrorCode =
  | "NO_FILE"
  | "EMPTY_FILE"
  | "UNSUPPORTED_FORMAT"
  | "FILE_TOO_LARGE"
  | "CORRUPTED_FILE"
  | "PASSWORD_PROTECTED"
  | "NO_TEXT"
  | "UNREADABLE_TEXT"
  | "INSUFFICIENT_CONTENT"
  | "NOT_A_RESUME"
  | "OLLAMA_UNAVAILABLE"
  | "MODEL_NOT_FOUND"
  | "LLM_TIMEOUT"
  | "LLM_INVALID_OUTPUT"
  | "UNKNOWN";

/** An expected failure with a stable code and a message that is safe to show the user. */
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public hint?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const ERROR_TITLES: Record<ErrorCode, string> = {
  NO_FILE: "No file selected",
  EMPTY_FILE: "The file is empty",
  UNSUPPORTED_FORMAT: "Unsupported file format",
  FILE_TOO_LARGE: "File is too large",
  CORRUPTED_FILE: "The file could not be opened",
  PASSWORD_PROTECTED: "The file is password-protected",
  NO_TEXT: "No readable text found",
  UNREADABLE_TEXT: "The text is unreadable",
  INSUFFICIENT_CONTENT: "Not enough content",
  NOT_A_RESUME: "This doesn't look like a resume",
  OLLAMA_UNAVAILABLE: "The local AI engine is not running",
  MODEL_NOT_FOUND: "AI model not installed",
  LLM_TIMEOUT: "The AI model timed out",
  LLM_INVALID_OUTPUT: "The AI model returned invalid output",
  UNKNOWN: "Something went wrong",
};

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  console.error("Unexpected error", error instanceof Error ? error.name : typeof error);
  return new AppError("UNKNOWN", "An unexpected error occurred while analysing the resume. Please try again.");
}
