import { AlertCircle, ArrowRight, BarChart3, FileText, Lock, ShieldCheck, UploadCloud, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { config } from "../config";
import { AppError } from "../lib/errors";
import { checkFile } from "../lib/extract";
import type { OllamaStatus } from "../lib/ollama";
import { formatBytes } from "../utils/format";

interface Props {
  ollama: OllamaStatus | null;
  onAnalyze: (file: File) => void;
}

const FEATURES = [
  { icon: ShieldCheck, title: "Resume check", text: "Detects empty, unreadable or non-resume documents." },
  { icon: BarChart3, title: "Explainable ATS score", text: "Six weighted criteria with evidence for every point." },
  { icon: Lock, title: "100% local", text: `Runs on your machine with ${config.model} via Ollama.` },
];

export function UploadView({ ollama, onAnalyze }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const select = (candidate: File | null | undefined) => {
    if (!candidate) return;
    try {
      checkFile(candidate);
      setFile(candidate);
      setError(null);
    } catch (e) {
      setFile(null);
      setError(e instanceof AppError ? `${e.message}${e.hint ? ` ${e.hint}` : ""}` : "This file cannot be used.");
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length > 1) {
      setError("Please drop a single resume file.");
      return;
    }
    select(event.dataTransfer.files[0]);
  };

  const submit = () => {
    if (!file) {
      setError("Please choose a resume file first.");
      return;
    }
    onAnalyze(file);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
      <section className="animate-fade-up text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          AI-Powered Resume Analysis & ATS Optimization
        </span>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-navy-950 sm:text-5xl">
          See your resume the way an <span className="bg-gradient-to-r from-brand-600 to-navy-800 bg-clip-text text-transparent">ATS</span> does
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-navy-600 sm:text-lg">
          Upload your resume to get an ATS compatibility score, a breakdown by criteria, and practical suggestions to improve it.
        </p>
      </section>

      {ollama && ollama.state !== "ready" && (
        <div role="status" className="mx-auto mt-8 flex max-w-2xl items-start gap-3 rounded-xl border border-warning/30 bg-amber-50 p-4 text-sm text-navy-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
          <div>
            <p className="font-semibold">AI engine not ready</p>
            <p className="mt-0.5 text-navy-600">{ollama.message}</p>
          </div>
        </div>
      )}

      <section className="animate-fade-up mx-auto mt-8 max-w-2xl rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(15,27,61,0.18)] sm:p-8">
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload resume: drop a file here or press Enter to browse"
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
            dragging ? "border-brand-500 bg-brand-50" : "border-navy-100 bg-navy-50/60 hover:border-brand-200 hover:bg-brand-50/50"
          }`}
        >
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-100 text-brand-600">
            <UploadCloud className="h-7 w-7" aria-hidden />
          </span>
          <p className="mt-4 font-semibold text-navy-900">
            Drag & drop your resume, or <span className="text-brand-600 underline underline-offset-2">browse</span>
          </p>
          <p className="mt-1 text-sm text-navy-600">PDF or DOCX · up to {config.maxUploadMb} MB</p>
          <input
            ref={input}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              select(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        {file && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-navy-100 bg-white p-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-navy-900 text-white">
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-navy-600">{formatBytes(file.size)}</p>
            </div>
            <button onClick={() => input.current?.click()} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">
              Replace
            </button>
            <button onClick={() => setFile(null)} className="rounded-lg p-1.5 text-navy-600 hover:bg-navy-50" aria-label="Remove file">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-critical">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}

        <button
          onClick={submit}
          disabled={!file}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3.5 font-semibold text-white shadow-sm transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:bg-navy-400"
        >
          Analyze Resume <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <p className="mt-3 text-center text-xs text-navy-600">Your file is processed in your browser and by your local AI model. Nothing is uploaded to the cloud.</p>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-navy-100 bg-white p-5">
            <Icon className="h-5 w-5 text-brand-600" aria-hidden />
            <p className="mt-3 font-semibold">{title}</p>
            <p className="mt-1 text-sm text-navy-600">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
