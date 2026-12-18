import { useState } from "react";
import { ErrorView } from "./components/ErrorView";
import { Header } from "./components/Header";
import { ProgressView } from "./components/ProgressView";
import { UploadView } from "./components/UploadView";
import { Dashboard } from "./components/dashboard/Dashboard";
import { useOllamaStatus } from "./hooks/useOllamaStatus";
import { analyzeResume } from "./lib/agents/orchestrator";
import { AppError, toAppError } from "./lib/errors";
import type { AnalysisResult, StageId } from "./types";

type View =
  | { name: "upload" }
  | { name: "analyzing"; file: File; stage: StageId }
  | { name: "error"; file: File | null; error: AppError }
  | { name: "result"; result: AnalysisResult };

export default function App() {
  const [view, setView] = useState<View>({ name: "upload" });
  const ollama = useOllamaStatus();

  const run = async (file: File) => {
    setView({ name: "analyzing", file, stage: "extract" });
    try {
      const result = await analyzeResume(file, (stage) => setView({ name: "analyzing", file, stage }));
      setView({ name: "result", result });
      window.scrollTo({ top: 0 });
    } catch (error) {
      setView({ name: "error", file, error: toAppError(error) });
      void ollama.refresh();
    }
  };

  const reset = () => setView({ name: "upload" });

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#ebe9fd_0%,_#f5f6fa_45%)]">
      <Header status={ollama.status} checking={ollama.checking} onRefresh={ollama.refresh} onHome={reset} />
      {view.name === "upload" && <UploadView ollama={ollama.status} onAnalyze={run} />}
      {view.name === "analyzing" && <ProgressView fileName={view.file.name} stage={view.stage} />}
      {view.name === "error" && (
        <ErrorView error={view.error} canRetry={!!view.file} onRetry={() => view.file && run(view.file)} onNewFile={reset} />
      )}
      {view.name === "result" && <Dashboard result={view.result} onNew={reset} />}
    </div>
  );
}
