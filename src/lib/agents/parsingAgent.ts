/**
 * Resume Parsing Agent. Layout rules give the baseline (contacts, dates, entries, bullets);
 * the LLM supplies semantic fields (names, titles, institutions, skill categories). Every
 * LLM value must appear in the resume text, otherwise it is dropped (no hallucinations).
 */
import type { Education, ParsedResume, PersonalInfo, Project, SkillCategory, Skills, WorkExperience } from "../../types";
import { objList, str, strList, wrapUntrusted } from "../ollama";
import {
  DATE_RANGE_RE,
  YEAR_RE,
  appearsIn,
  dedupe,
  findEmails,
  findPhone,
  findUrls,
  hasMetric,
  mergedMonths,
  parseDateToken,
  sectionLines,
  sectionText,
  splitEntries,
  stripBullet,
  type Entry,
  type Sections,
} from "../text";
import type { LLMGateway } from "./llmGateway";

const MAX_LLM_ROLES = 4;
const SKILL_KEYS: SkillCategory[] = ["languages", "frameworks", "databases", "cloud", "aiMl", "tools", "other"];
const LLM_SKILL_FIELDS: Record<SkillCategory, string> = {
  languages: "programming_languages",
  frameworks: "frameworks_and_libraries",
  databases: "databases",
  cloud: "cloud_and_devops",
  aiMl: "ai_ml",
  tools: "tools",
  other: "other",
};
const SEPARATORS = /\s*(?:\||•|·|\s[-–—]\s|,\s|\bat\b|@)\s*/;

const verified = (value: string | null, source: string) => (value && appearsIn(value, source) ? value : null);

function segments(text: string): string[] {
  return text
    .replace(new RegExp(DATE_RANGE_RE.source, "gi"), " ")
    .split(SEPARATORS)
    .map((s) => s?.replace(/^[\s,\-–|()]+|[\s,\-–|()]+$/g, "") ?? "")
    .filter(Boolean);
}

// ---- personal information ---------------------------------------------------------------
async function parsePersonal(text: string, sections: Sections, llm: LLMGateway): Promise<PersonalInfo> {
  const header = (sections.header.length ? sections.header : text.split("\n")).slice(0, 10).join("\n");
  const urls = findUrls(text);
  const linkedin = urls.find((u) => /linkedin\.com/i.test(u)) ?? null;
  const github = urls.find((u) => /github\.com/i.test(u)) ?? null;
  const portfolio = urls.find((u) => u !== linkedin && u !== github) ?? null;

  const ai = await llm.ask(
    "contact details",
    "The text below is the top of a resume. Find the person's full name and location (city, state or country) " +
      `exactly as written. Use null if not present.\n\n${wrapUntrusted(header, 600)}\n\n` +
      'Answer with JSON exactly like: {"full_name": "...", "location": "..."}',
    (v) => ({ name: str(v.full_name), location: str(v.location) }),
    80,
  );
  const location = verified(ai?.location ?? null, header);
  return {
    fullName: verified(ai?.name ?? null, header) ?? nameFromLayout(header),
    email: findEmails(text)[0] ?? null,
    phone: findPhone(text),
    location: location && !location.includes("@") && !location.includes("/") ? location : null,
    linkedin,
    github,
    portfolio,
  };
}

/** Fallback: first line made only of 2-4 capitalised name-like words. */
function nameFromLayout(header: string): string | null {
  for (const line of header.split("\n").slice(0, 3)) {
    const words = line.trim().split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && words.every((w) => /^\p{Lu}[\p{L}.'-]*$/u.test(w))) return line.trim();
  }
  return null;
}

// ---- experience -------------------------------------------------------------------------
async function parseRole(entry: Entry, useLlm: boolean, llm: LLMGateway): Promise<WorkExperience> {
  const header = entry.header.join("\n");
  const match = header.match(DATE_RANGE_RE) ?? [...entry.header, ...entry.content].join("\n").match(DATE_RANGE_RE);
  let title: string | null = null;
  let company: string | null = null;
  if (useLlm && header) {
    const ai = await llm.ask(
      "work experience",
      "The text below is the heading of one job entry from a resume. Extract the job title and the company or " +
        `organisation name exactly as written. Use null if missing.\n\n${wrapUntrusted(header, 400)}\n\n` +
        'Answer with JSON exactly like: {"job_title": "...", "company": "..."}',
      (v) => ({ title: str(v.job_title), company: str(v.company) }),
      80,
    );
    title = verified(ai?.title ?? null, header);
    company = verified(ai?.company ?? null, header);
  }
  if (!title && !company) {
    // Layout fallback: the first segment is usually the role, the second the organisation.
    const parts = segments(header);
    title = parts[0] ?? null;
    company = parts[1] ?? null;
  }
  return {
    title,
    company,
    duration: match?.[0] ?? null,
    start: match?.[1] ?? null,
    end: match?.[2] ?? null,
    bullets: entry.content.filter((b) => !hasMetric(b)),
    achievements: entry.content.filter(hasMetric),
  };
}

function totalMonths(roles: WorkExperience[]): number | null {
  if (!roles.length) return null;
  const intervals: [Date, Date][] = [];
  for (const role of roles) {
    const start = parseDateToken(role.start);
    const end = parseDateToken(role.end);
    if (!start || !end || end < start) return null; // not reliably derivable
    intervals.push([start, end]);
  }
  return mergedMonths(intervals);
}

// ---- education --------------------------------------------------------------------------
async function parseEducation(sections: Sections, llm: LLMGateway): Promise<Education[]> {
  const source = sectionText(sections, "education");
  if (!source) return [];
  const ai = await llm.ask(
    "education",
    "The text below is the education section of a resume. List each qualification, copying names exactly as written. " +
      `Use null when a field is missing. Do not guess.\n\n${wrapUntrusted(source, 1500)}\n\n` +
      'Answer with JSON exactly like: {"education": [{"institution": "...", "degree": "...", "graduation_year": "2020"}]}',
    (v) => objList(v.education, 8).map((e) => ({ institution: str(e.institution), degree: str(e.degree), year: str(e.graduation_year) })),
    300,
  );
  const fromAi = (ai ?? [])
    .map((e) => ({
      institution: verified(e.institution, source),
      degree: verified(e.degree, source),
      year: e.year && /\b(19|20)\d{2}\b/.test(e.year) ? verified(e.year, source) : null,
    }))
    .filter((e) => e.institution || e.degree);
  if (fromAi.length) return fromAi;
  // Layout fallback: one entry per block.
  return splitEntries(sectionLines(sections, "education")).map((entry) => {
    const all = [...entry.header, ...entry.content].join(" ");
    const years = all.match(YEAR_RE) ?? [];
    return { institution: segments(entry.header[0] ?? entry.content[0] ?? "")[0] ?? null, degree: null, year: years.at(-1) ?? null };
  });
}

// ---- skills -----------------------------------------------------------------------------
async function parseSkills(text: string, sections: Sections, llm: LLMGateway): Promise<Skills> {
  const skillsText = sectionText(sections, "skills");
  const context = sectionText(sections, "experience", "projects");
  const source = [skillsText, context].filter(Boolean).join("\n").slice(0, 1800) || text.slice(0, 1800);
  const fields = SKILL_KEYS.map((k) => LLM_SKILL_FIELDS[k]);
  const ai = await llm.ask(
    "skills",
    "List the technical skills, technologies and tools explicitly written in the resume text below and sort each " +
      `into exactly one category: ${fields.join(", ")}. Copy each name as written; include only items that appear in the text.\n\n` +
      `${wrapUntrusted(source, 1800)}\n\n` +
      `Answer with JSON exactly like: {${fields.map((f) => `"${f}": []`).join(", ")}}`,
    (v) => Object.fromEntries(SKILL_KEYS.map((k) => [k, strList(v[LLM_SKILL_FIELDS[k]])])) as Skills,
    450,
  );
  const result = Object.fromEntries(SKILL_KEYS.map((k) => [k, [] as string[]])) as Skills;
  const seen = new Set<string>();
  for (const key of SKILL_KEYS) {
    for (const skill of ai?.[key] ?? []) {
      const id = skill.toLowerCase();
      if (seen.has(id) || skill.split(/\s+/).length > 5 || !appearsIn(skill, text)) continue;
      seen.add(id);
      result[key].push(skill);
    }
  }
  if (!seen.size && skillsText) result.other = skillsFromLayout(skillsText);
  return result;
}

/** Fallback: split a skills section on list delimiters ("Label: a, b | c"). */
function skillsFromLayout(skillsText: string): string[] {
  const items = skillsText.split("\n").flatMap((line) => {
    const body = stripBullet(line).includes(":") ? stripBullet(line).split(":").slice(1).join(":") : stripBullet(line);
    return body.split(/[,|•;·/]|\s{2,}/).map((s) => s.trim().replace(/\.$/, ""));
  });
  return dedupe(items.filter((i) => i && i.split(/\s+/).length <= 5 && i.length <= 40)).slice(0, 40);
}

// ---- projects & certifications ----------------------------------------------------------
function parseProjects(sections: Sections, knownSkills: string[]): Project[] {
  return splitEntries(sectionLines(sections, "projects"))
    .slice(0, 10)
    .map((entry) => {
      const all = [...entry.header, ...entry.content].join("\n");
      return {
        name: segments(entry.header[0] ?? "")[0] ?? null,
        description: entry.header.slice(1).join(" ") || entry.content[0] || null,
        technologies: knownSkills.filter((s) => appearsIn(s, all)),
        bullets: entry.content,
      };
    })
    .filter((p) => p.name || p.bullets.length);
}

const parseCertifications = (sections: Sections) =>
  sectionLines(sections, "certifications").map(stripBullet).filter((c) => c.length >= 3).slice(0, 15);

export async function parseResume(text: string, sections: Sections, llm: LLMGateway): Promise<ParsedResume> {
  const personal = await parsePersonal(text, sections, llm);
  const entries = splitEntries(sectionLines(sections, "experience")).slice(0, 10);
  const experience: WorkExperience[] = [];
  for (const [index, entry] of entries.entries()) {
    const role = await parseRole(entry, index < MAX_LLM_ROLES, llm);
    if (role.title || role.company || role.bullets.length || role.achievements.length) experience.push(role);
  }
  const education = await parseEducation(sections, llm);
  const skills = await parseSkills(text, sections, llm);
  return {
    personal,
    summary: sectionLines(sections, "summary").join(" ") || null,
    experience,
    education,
    skills,
    projects: parseProjects(sections, Object.values(skills).flat()),
    certifications: parseCertifications(sections),
    totalExperienceMonths: totalMonths(experience),
    sections: Object.keys(sections.sections).sort(),
  };
}
