# ResumeIQ: AI Resume Parser & ATS Scorer (POC)

ResumeIQ analyses a PDF or DOCX resume and gives it an ATS (Applicant Tracking System) score out of 100. It runs entirely on your machine:

- The resume is read in the browser.
- The AI steps use a free local model (Phi) through [Ollama](https://ollama.com).

There is no backend, no API key and no cloud service, and the resume is never uploaded anywhere.

## Quick start

1. Install Ollama from https://ollama.com/download, then pull the model:

   ```powershell
   ollama pull phi
   ```

   Make sure Ollama is running. The desktop app starts it automatically; otherwise run `ollama serve`.

2. Install the dependencies and start the app (Node.js 20+):

   ```powershell
   npm install
   npm run dev
   ```

3. Open http://localhost:5173, upload a resume and click **Analyze Resume**.

The header shows **AI ready** once Ollama and the model are detected. One analysis takes roughly 1–2 minutes on a CPU.

## How it works

The orchestrator in `src/lib/agents/orchestrator.ts` runs these steps in order:

| Step | What it does |
|---|---|
| 1. Extract | Reads the text in the browser with pdf.js (PDF) or mammoth (DOCX), and validates type, size, corrupted files, password protection and empty documents. |
| 2. Validate | Rule-based resume signals (sections, contact details, dates, readability) are combined with an LLM classification (`VALID_RESUME`, `NOT_A_RESUME` or `INSUFFICIENT_CONTENT`). Irrelevant documents are rejected here. |
| 3. Parse | Regex handles formats (email, phone, URLs, dates, bullets). The LLM extracts the name, location, job titles, education and skill categories. |
| 4. Keywords | The LLM finds action verbs. Code counts metrics and detects keyword stuffing. |
| 5. Score | Deterministic code computes the score. The LLM never decides it. |
| 6. Recommend | Prioritised fixes come from the score checks, plus a short AI assessment. |

**Anti-hallucination:** every value the LLM extracts must appear in the resume text, or it is discarded.

**Prompt injection:** resume text is wrapped as untrusted data, and the model is told never to follow instructions inside it.

### ATS criteria (total 100)

| Criterion | Weight |
|---|---:|
| Structure & Formatting | 20 |
| Keywords & Skills | 25 |
| Experience & Achievements | 25 |
| Education & Certifications | 10 |
| Projects & Practical Work | 10 |
| Contact Information | 10 |

**Bands:** 85+ Excellent · 70–84 Good · 50–69 Needs Improvement · below 50 Poor (configurable in `src/config.ts`).

## Configuration (optional)

Create a `.env.local` file in the project root:

```
VITE_OLLAMA_MODEL=phi               # any locally pulled Ollama model, e.g. phi3:mini
VITE_OLLAMA_URL=http://localhost:11434
VITE_OLLAMA_TIMEOUT_MS=120000
```

Stronger small models such as `phi3:mini` or `qwen2.5:3b` give noticeably better extraction. Pull the model with `ollama pull <name>` before you set it here.

## Error handling

| Situation | What the user sees |
|---|---|
| No file, empty file, wrong format, larger than 10 MB | Inline message on the upload card |
| Corrupted or password-protected PDF/DOCX | "The file could not be opened" / "password-protected" |
| Scanned PDF with no text, or a blank document | "No readable text found" |
| Random characters or unreadable text | "The text is unreadable" |
| Not a resume (article, invoice…) | "This doesn't look like a resume", with the AI's reason |
| Ollama not running or model not installed | A setup message with the exact command to run, and a **Try again** button |
| LLM timeout or invalid JSON during analysis | The analysis continues with rule-based fallbacks, and a notice lists the affected steps |

## Known limitations

- Phi-2 is a small model, so skill categorisation and location detection are sometimes incomplete. Missed items lower the score rather than being invented.
- There is no OCR, so scanned or image-only PDFs can't be analysed.
- This is a proof of concept: there are no automated tests, and analysis history isn't stored.
- The Ollama proxy is provided by the Vite dev/preview server (`npm run dev` or `npm run preview`). A static deployment would need its own proxy to Ollama.
