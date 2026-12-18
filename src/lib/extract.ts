/** Upload validation and in-browser text extraction (the file never leaves the machine). */
import mammoth from "mammoth";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { config } from "../config";
import { AppError } from "./errors";
import { createLogger } from "./logger";

const log = createLogger("extract");

GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_PAGES = 20;
const MAX_CHARS = 40_000;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // encrypted Office files

export interface ExtractedDocument {
  text: string;
  type: "pdf" | "docx";
  pageCount: number;
  wordCount: number;
}

/** Quick checks that need no file reading; used by the upload card for instant feedback. */
export function checkFile(file: File | null): "pdf" | "docx" {
  if (!file) throw new AppError("NO_FILE", "Please choose a PDF or DOCX resume to analyse.");
  const name = file.name.toLowerCase();
  const type = name.endsWith(".pdf") ? "pdf" : name.endsWith(".docx") ? "docx" : null;
  if (!type) throw new AppError("UNSUPPORTED_FORMAT", "Only PDF and DOCX files are supported.", "Save your resume as PDF or Word (.docx) and try again.");
  const expectedMime = type === "pdf" ? "application/pdf" : DOCX_MIME;
  if (file.type && file.type !== expectedMime && file.type !== "application/octet-stream") {
    throw new AppError("UNSUPPORTED_FORMAT", "The file type does not match its extension.", "Upload a genuine PDF or DOCX file.");
  }
  if (file.size === 0) throw new AppError("EMPTY_FILE", "The selected file is empty (0 bytes).", "Choose the file that contains your resume.");
  if (file.size > config.maxUploadMb * 1024 * 1024) {
    throw new AppError("FILE_TOO_LARGE", `The file is larger than ${config.maxUploadMb} MB.`, "Compress the PDF or remove images and try again.");
  }
  return type;
}

function normalize(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t\xa0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CHARS);
}

async function extractPdf(data: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const bytes = new Uint8Array(data);
  const header = new TextDecoder().decode(bytes.slice(0, 1024));
  if (!header.includes("%PDF-")) throw new AppError("CORRUPTED_FILE", "This file is not a valid PDF or it is damaged.");

  const task = getDocument({ data: bytes });
  let pdf;
  try {
    pdf = await task.promise;
  } catch (error) {
    void task.destroy();
    const name = (error as { name?: string })?.name;
    log.warn("PDF open failed", { error: name });
    if (name === "PasswordException") {
      throw new AppError("PASSWORD_PROTECTED", "This PDF is password-protected.", "Remove the password (e.g. print to a new PDF) and upload again.");
    }
    throw new AppError("CORRUPTED_FILE", "The PDF is corrupted or cannot be opened.", "Re-export the resume to PDF and try again.");
  }
  try {
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      let line = "";
      let lastY: number | null = null;
      const lines: string[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = item.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 2 && line.trim()) {
          lines.push(line);
          line = "";
        }
        line += item.str;
        lastY = y;
        if (item.hasEOL) {
          lines.push(line);
          line = "";
        }
      }
      if (line.trim()) lines.push(line);
      pages.push(lines.join("\n"));
    }
    return { text: pages.join("\n"), pages: pdf.numPages };
  } catch (error) {
    log.warn("PDF text extraction failed", { error: (error as Error)?.message });
    throw new AppError("CORRUPTED_FILE", "The PDF content could not be read.");
  } finally {
    void task.destroy();
  }
}

async function extractDocx(data: ArrayBuffer): Promise<string> {
  const head = new Uint8Array(data.slice(0, 8));
  if (OLE_SIGNATURE.every((b, i) => head[i] === b)) {
    throw new AppError("PASSWORD_PROTECTED", "This Word document is password-protected.", "Remove the password in Word and save again.");
  }
  if (head[0] !== 0x50 || head[1] !== 0x4b) throw new AppError("CORRUPTED_FILE", "This file is not a valid DOCX document or it is damaged.");
  try {
    return (await mammoth.extractRawText({ arrayBuffer: data })).value;
  } catch (error) {
    log.warn("DOCX extraction failed", { error: (error as Error)?.message });
    throw new AppError("CORRUPTED_FILE", "The DOCX file is corrupted or cannot be opened.", "Open it in Word, save a new copy and try again.");
  }
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  const type = checkFile(file);
  const data = await file.arrayBuffer();
  let text: string;
  let pageCount = 1;
  if (type === "pdf") {
    const result = await extractPdf(data);
    text = result.text;
    pageCount = result.pages;
  } else {
    text = await extractDocx(data);
  }
  text = normalize(text);
  if (!text) {
    throw new AppError(
      "NO_TEXT",
      "No readable text was found in this document.",
      type === "pdf" ? "It may be a scanned image. Export your resume as a text-based PDF." : "The document appears to be blank.",
    );
  }
  return { text, type, pageCount, wordCount: text.split(/\s+/).filter(Boolean).length };
}
