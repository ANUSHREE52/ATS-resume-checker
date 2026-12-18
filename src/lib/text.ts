/**
 * Format-based text helpers: section splitting, contacts, dates, bullets, evidence checks.
 * The heading list is intentionally small and generic; it is only used to split the resume
 * into sections. Skill and keyword analysis is done by the LLM.
 */

const SECTION_HEADINGS: Record<string, string[]> = {
  summary: ["summary", "professional summary", "profile", "about me", "overview", "objective", "career objective"],
  experience: ["experience", "work experience", "professional experience", "employment", "work history", "employment history", "internships", "internship"],
  education: ["education", "academic background", "qualifications"],
  skills: ["skills", "technical skills", "core competencies", "technologies"],
  projects: ["projects", "personal projects", "academic projects"],
  certifications: ["certifications", "certificates", "licenses"],
  achievements: ["achievements", "accomplishments", "awards", "honors"],
};

const HEADING_LOOKUP = new Map(
  Object.entries(SECTION_HEADINGS).flatMap(([key, variants]) => variants.map((v) => [v, key] as const)),
);
const BULLET = /^\s*([•▪●◦►‣⁃∙·■◆○❖➢➤✓✔*\-–>]|\d{1,2}[.)])\s+/;

export interface Sections {
  header: string[];
  sections: Record<string, string[]>;
}

export const isBullet = (line: string) => BULLET.test(line);
export const stripBullet = (line: string) => line.replace(BULLET, "").trim();

function headingKey(line: string): string | null {
  if (line.length > 40 || isBullet(line)) return null;
  const normalized = line.toLowerCase().replace(/[^a-z ]+/g, " ").split(/\s+/).filter(Boolean).join(" ");
  return HEADING_LOOKUP.get(normalized) ?? null;
}

export function splitSections(text: string): Sections {
  const result: Sections = { header: [], sections: {} };
  let current = result.header;
  for (const raw of text.split("\n")) {
    const line = raw.trim().replace(/:$/, "").trim();
    if (!line) continue;
    const key = headingKey(line);
    if (key) {
      current = result.sections[key] ??= [];
      continue;
    }
    current.push(raw.trim());
  }
  return result;
}

export const sectionLines = (s: Sections, ...keys: string[]) => keys.flatMap((k) => s.sections[k] ?? []);
export const sectionText = (s: Sections, ...keys: string[]) => sectionLines(s, ...keys).join("\n");

// ---- contacts ------------------------------------------------------------------------
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE = /(?<![\w/])(\+?\(?\d{1,4}\)?[\s.-]?)?(\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}(?![\w/])/g;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s,;|)]*)?/gi;

export const findEmails = (text: string) => [...new Set(text.match(EMAIL_RE) ?? [])];

export function findPhone(text: string): string | null {
  for (const match of text.matchAll(PHONE_RE)) {
    const candidate = match[0].trim();
    const digits = candidate.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15 && !DATE_RANGE_RE.test(candidate)) return candidate;
  }
  return null;
}

export function findUrls(text: string): string[] {
  const urls: string[] = [];
  for (const match of text.matchAll(URL_RE)) {
    const url = match[0].replace(/\.$/, "");
    const start = match.index ?? 0;
    if (start > 0 && text[start - 1] === "@") continue; // e-mail domain
    if (url.includes("@")) continue;
    if (/^(https?:|www\.)/i.test(url) || url.includes("/")) urls.push(url);
  }
  return [...new Set(urls)];
}

// ---- dates ---------------------------------------------------------------------------
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const DATE_TOKEN = `(?:${MONTH}\\s*,?\\s*\\d{4}|\\d{1,2}[/.-]\\d{4}|\\d{4})`;
const OPEN_END = "(?:present|current|now|ongoing|till date|to date|today)";
export const DATE_RANGE_RE = new RegExp(`(${DATE_TOKEN})\\s*(?:-|–|—|to|until)\\s*(${DATE_TOKEN}|${OPEN_END})`, "i");
export const YEAR_RE = /\b(19[5-9]\d|20\d{2})\b/g;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseDateToken(token: string | null): Date | null {
  if (!token) return null;
  const t = token.trim().toLowerCase();
  if (new RegExp(`^${OPEN_END}$`).test(t)) return new Date();
  const year = t.match(/\d{4}/);
  if (!year) return null;
  let month = 0;
  const numeric = t.match(/^(\d{1,2})[/.-]\d{4}/);
  if (numeric && +numeric[1] >= 1 && +numeric[1] <= 12) month = +numeric[1] - 1;
  else {
    const index = MONTHS.findIndex((m) => t.startsWith(m));
    if (index >= 0) month = index;
  }
  return new Date(+year[0], month, 1);
}

const monthsBetween = (a: Date, b: Date) =>
  Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + 1);

/** Total months covered by possibly overlapping intervals. */
export function mergedMonths(intervals: [Date, Date][]): number {
  const sorted = [...intervals].sort((x, y) => x[0].getTime() - y[0].getTime());
  let total = 0;
  let current: [Date, Date] | null = null;
  for (const [start, end] of sorted) {
    if (!current || start > current[1]) {
      if (current) total += monthsBetween(current[0], current[1]);
      current = [start, end];
    } else if (end > current[1]) current[1] = end;
  }
  if (current) total += monthsBetween(current[0], current[1]);
  return total;
}

/** True if a line contains a quantity other than dates (%, money, counts...). */
export const hasMetric = (line: string) =>
  /\d/.test(line.replace(new RegExp(DATE_RANGE_RE.source, "gi"), " ").replace(YEAR_RE, " "));

// ---- entries -------------------------------------------------------------------------
export interface Entry {
  header: string[];
  content: string[];
}

const MAX_HEADER_WORDS = 14;

/** A wrapped PDF line continuing the previous bullet. */
function isContinuation(previous: string, line: string): boolean {
  if (/^[a-z,;&(]/.test(line)) return true;
  if (DATE_RANGE_RE.test(line)) return false;
  const words = line.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  const capitalized = words.length ? words.filter((w) => /^[A-Z]/.test(w)).length / words.length : 1;
  return previous.length >= 70 && !/[.:]$/.test(previous.trim()) && capitalized < 0.6;
}

/** Group section lines into entries: a header block followed by its bullets/paragraphs. */
export function splitEntries(lines: string[]): Entry[] {
  const entries: Entry[] = [];
  let current: Entry | null = null;
  let previousWasContent = false;
  for (const line of lines) {
    const bullet = isBullet(line);
    const text = bullet ? stripBullet(line) : line.trim();
    if (!text) continue;
    if (!bullet && previousWasContent && current && isContinuation(current.content.at(-1)!, text)) {
      current.content[current.content.length - 1] += ` ${text}`;
      continue;
    }
    const isHeader = !bullet && text.split(/\s+/).length <= MAX_HEADER_WORDS;
    if (!current || (isHeader && current.content.length)) {
      current = { header: [], content: [] };
      entries.push(current);
    }
    if (isHeader && !current.content.length) {
      current.header.push(text);
      previousWasContent = false;
    } else {
      current.content.push(text);
      previousWasContent = true;
    }
  }
  return entries;
}

// ---- evidence ------------------------------------------------------------------------
export const normalizeTerm = (term: string) => term.toLowerCase().split(/\s+/).filter(Boolean).join(" ");
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function termPattern(term: string, flags = ""): RegExp {
  const body = escapeRegex(normalizeTerm(term)).replace(/ /g, "\\s+");
  return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`, flags);
}

/** Evidence check: does `term` appear in `text` as a whole word/phrase? */
export function appearsIn(term: string | null | undefined, text: string): boolean {
  if (!term || !normalizeTerm(term) || term.length > 80) return false;
  return termPattern(term).test(text.toLowerCase());
}

export const countOccurrences = (term: string, text: string) =>
  (text.toLowerCase().match(termPattern(term, "g")) ?? []).length;

export function dedupe(items: string[]): string[] {
  const seen = new Map<string, string>();
  for (const item of items) {
    const key = normalizeTerm(item);
    if (key && !seen.has(key)) seen.set(key, item.trim());
  }
  return [...seen.values()];
}
