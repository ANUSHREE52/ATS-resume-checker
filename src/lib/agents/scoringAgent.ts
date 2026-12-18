/**
 * ATS Scoring Agent - deterministic and explainable. Each criterion is a set of checks; a check
 * earns part of the criterion's weight, records evidence when it scores, and records an issue
 * (with why/how to fix) when it loses points. The LLM never produces the score.
 * Protected characteristics (age, gender, religion, ethnicity, photos) are never considered.
 */
import { config } from "../../config";
import type { Band, Criterion, KeywordAnalysis, ParsedResume } from "../../types";

export const CRITERIA = [
  { key: "structure", name: "Structure & Formatting", weight: 20 },
  { key: "skills", name: "Keywords & Skills", weight: 25 },
  { key: "experience", name: "Experience & Achievements", weight: 25 },
  { key: "education", name: "Education & Certifications", weight: 10 },
  { key: "projects", name: "Projects & Practical Work", weight: 10 },
  { key: "contact", name: "Contact Information", weight: 10 },
] as const;

export interface Finding {
  area: string;
  pointsLost: number;
  issue: string;
  why: string;
  fix: string;
}

interface Check {
  share: number; // fraction of the criterion this check is worth
  ratio: number; // 0..1 achieved (negative shares are penalties)
  evidence: string;
  issue: string;
  why: string;
  fix: string;
}

export interface ScoringInput {
  resume: ParsedResume;
  keywords: KeywordAnalysis;
  wordCount: number;
  pageCount: number;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const check = (share: number, ratio: number | boolean, evidence: string, issue: string, why: string, fix: string): Check => ({
  share, ratio: clamp(Number(ratio)), evidence, issue, why, fix,
});

function structure({ resume, keywords, wordCount, pageCount }: ScoringInput): Check[] {
  const s = new Set(resume.sections);
  const length = wordCount >= 250 && wordCount <= 1200 ? 1 : wordCount >= 150 && wordCount <= 1800 ? 0.5 : 0;
  return [
    check(0.2, s.has("skills"), "Skills section found", "No clearly labelled Skills section",
      "ATS parsers look for a standard 'Skills' heading to index your competencies.", "Add a section titled 'Skills'."),
    check(0.2, s.has("education"), "Education section found", "No clearly labelled Education section",
      "A missing heading can hide your education from the parser.", "Add a section titled 'Education'."),
    check(0.2, s.has("experience") || s.has("projects"), "Experience or projects section found", "No Experience or Projects section",
      "Demonstrated experience is the main thing ATS rank on.", "Add 'Work Experience' (or 'Projects' if you are a fresher)."),
    check(0.1, s.has("summary"), "Professional summary found", "No professional summary",
      "A short summary gives a keyword-rich overview of your profile.", "Add a 2-3 line summary at the top."),
    check(0.15, length, `${wordCount} words`, `Length (${wordCount} words) is outside the typical 250-1200 range`,
      "Very short resumes lack keywords; very long ones dilute relevance.", "Aim for one to two pages of focused content."),
    check(0.1, keywords.bulletCount / 6, `${keywords.bulletCount} bullet points`, "Few bullet points",
      "Bullets are easier for ATS and recruiters to scan than paragraphs.", "Present responsibilities and results as short bullets."),
    check(0.05, pageCount <= 2, `${pageCount} page(s)`, `${pageCount} pages long`,
      "Long documents are often truncated or skimmed.", "Condense the resume to at most two pages."),
  ];
}

function skills({ resume, keywords }: ScoringInput): Check[] {
  const all = Object.values(resume.skills).flat();
  const technical = all.length - resume.skills.other.length;
  const categories = (["languages", "frameworks", "databases", "cloud", "aiMl", "tools"] as const).filter((k) => resume.skills[k].length).length;
  const inContext = keywords.strongKeywords.length / Math.max(1, all.length);
  const checks = [
    // Distinct terms with diminishing returns: repeating a keyword earns nothing.
    check(0.35, Math.log1p(technical) / Math.log1p(15), `${technical} distinct technical skills`, "Limited range of technical skills",
      "ATS ranking depends on matching distinct, relevant terms.", "List the specific technologies and tools you have actually used."),
    check(0.2, categories / 4, `Skills span ${categories} categories`, "Skills cover few categories",
      "Breadth across languages, frameworks, databases and tools shows a rounded profile.", "Group skills by type where you have them."),
    check(0.3, inContext, `${keywords.strongKeywords.length} skills shown in experience/projects`, "Many skills are only listed, not shown in context",
      "Keywords used inside experience and project descriptions carry more weight.", "Mention key skills in your bullets, showing how you used them."),
    check(0.15, resume.sections.includes("skills"), "Skills organised in a dedicated section", "Skills are not in a dedicated section",
      "A dedicated section is parsed most reliably.", "Add a 'Skills' section."),
  ];
  if (keywords.stuffed.length) {
    const terms = keywords.stuffed.map((s) => `${s.term} (${s.count}x)`).join(", ");
    checks.push({ share: -Math.min(0.3, 0.1 * keywords.stuffed.length), ratio: 1, evidence: "", issue: `Possible keyword stuffing: ${terms}`,
      why: "ATS and recruiters penalise unnatural repetition.", fix: "Mention each skill where it is relevant instead of repeating it." });
  }
  return checks;
}

function experience({ resume, keywords }: ScoringInput): Check[] {
  const roles = resume.experience;
  if (!roles.length) {
    return [check(1, 0, "", "No work experience or internships found",
      "Work history is the most heavily weighted part of most ATS evaluations.", "Add roles with title, organisation, dates and achievements.")];
  }
  const n = roles.length;
  const bullets = roles.reduce((sum, r) => sum + r.bullets.length + r.achievements.length, 0);
  const achievements = roles.reduce((sum, r) => sum + r.achievements.length, 0);
  return [
    check(0.2, 1, `${n} role(s) listed`, "", "", ""),
    check(0.15, roles.filter((r) => r.title && r.company).length / n, "Job titles and organisations identified",
      "Some roles lack a clear job title or organisation", "ATS extract title and employer to match requirements.", "Write each role as 'Job Title, Company'."),
    check(0.15, roles.filter((r) => r.start && r.end).length / n, "Employment dates provided", "Some roles are missing dates",
      "ATS calculate experience from dates.", "Add start and end dates (e.g. 'Jan 2021 - Mar 2023') to every role."),
    check(0.15, bullets / n / 3, `${(bullets / n).toFixed(1)} bullets per role`, "Roles have few descriptive bullets",
      "Detailed bullets give ATS more keywords and recruiters more evidence.", "Add 3-5 bullets per role covering what you did and the outcome."),
    check(0.15, keywords.bulletsWithVerbs / Math.max(1, keywords.bulletCount), `${keywords.bulletsWithVerbs} bullets start with action verbs`,
      `Many bullets don't start with strong action verbs${keywords.weakPhrases[0] ? ` (e.g. "${keywords.weakPhrases[0]}")` : ""}`,
      "Action verbs make contributions clear and are favoured by recruiters.", "Start bullets with verbs like Developed, Led, Improved, Automated."),
    check(0.2, achievements / Math.max(1, bullets) / 0.4, `${achievements} quantified achievement(s)`, "Few measurable achievements",
      "Numbers (%, time saved, users, revenue) make impact concrete.", "Add real metrics to your achievements where you have them."),
  ];
}

function education({ resume }: ScoringInput): Check[] {
  const first = resume.education[0];
  const certs = resume.certifications.length;
  return [
    check(0.35, !!first, `${resume.education.length} education entr${resume.education.length === 1 ? "y" : "ies"}`, "No education details found",
      "Many ATS filters require a minimum qualification.", "Add your highest qualification with institution and year."),
    check(0.2, !!first?.degree, `Degree: ${first?.degree ?? ""}`, "Degree name not clearly identified",
      "ATS match degree names against requirements.", "Write the full degree name, e.g. 'Bachelor of Technology in Computer Science'."),
    check(0.15, !!first?.institution, `Institution: ${first?.institution ?? ""}`, "Institution not clearly identified",
      "Institution names are indexed by ATS.", "Include the full institution name."),
    check(0.1, !!first?.year, `Graduation year: ${first?.year ?? ""}`, "Graduation year missing",
      "Some ATS filters use graduation dates.", "Add your graduation (or expected) year."),
    check(0.2, certs / 2, `${certs} certification(s)`, "Few or no certifications",
      "Relevant certifications are verifiable, searchable credentials.", "List relevant certifications you hold, with issuer and date."),
  ];
}

function projects({ resume }: ScoringInput): Check[] {
  const list = resume.projects;
  if (!list.length) {
    const practical = resume.experience.some((r) => r.bullets.length + r.achievements.length >= 2);
    return [check(1, practical ? 0.5 : 0, "Practical experience shown through work history", "No Projects section",
      "Projects demonstrate hands-on skills, especially early in a career.", "Add 2-3 projects with the technologies used and your contribution.")];
  }
  const n = list.length;
  return [
    check(0.35, n / 2, `${n} project(s)`, "Only one project listed", "Several projects show consistent practical work.", "Add another relevant project if you have one."),
    check(0.25, list.filter((p) => p.technologies.length).length / n, "Projects name their technologies", "Some projects don't mention technologies",
      "Technologies inside projects are strong contextual keywords.", "Name the main technologies for each project."),
    check(0.25, list.filter((p) => p.bullets.length >= 2 || (p.description ?? "").split(" ").length >= 12).length / n,
      "Projects are described in detail", "Some projects lack detail", "Recruiters need to see what you built and your role.",
      "Describe the goal, your contribution and the result."),
    check(0.15, list.some((p) => p.bullets.some((b) => /\d/.test(b))), "Projects include measurable outcomes", "Projects lack measurable outcomes",
      "Outcomes (users, speed, accuracy) show impact.", "Add real results where available."),
  ];
}

function contact({ resume }: ScoringInput): Check[] {
  const p = resume.personal;
  return [
    check(0.2, !!p.fullName, "Name identified", "Name not clearly identified", "ATS use your name to create the candidate record.", "Put your full name on the first line."),
    check(0.3, !!p.email, "E-mail present", "No e-mail address", "Recruiters can't contact you without one.", "Add a professional e-mail address."),
    check(0.25, !!p.phone, "Phone number present", "No phone number", "Many recruiters call shortlisted candidates.", "Add a phone number with country code."),
    check(0.15, !!p.linkedin, "LinkedIn profile present", "No LinkedIn URL", "Recruiters routinely check LinkedIn.", "Add your LinkedIn profile URL."),
    check(0.05, !!p.location, "Location present", "No location", "Some searches filter by location.", "Add your city and country."),
    check(0.05, !!(p.github || p.portfolio), "GitHub/portfolio link present", "No GitHub or portfolio link",
      "Work samples strengthen technical profiles.", "Add a GitHub or portfolio link if you have one."),
  ];
}

const CHECKS: Record<(typeof CRITERIA)[number]["key"], (d: ScoringInput) => Check[]> = {
  structure, skills, experience, education, projects, contact,
};

export function bandFor(score: number): Band {
  const { excellent, good, needsImprovement } = config.bands;
  if (score >= excellent) return "Excellent";
  if (score >= good) return "Good";
  if (score >= needsImprovement) return "Needs Improvement";
  return "Poor";
}

export function scoreResume(data: ScoringInput) {
  const criteria: Criterion[] = [];
  const findings: Finding[] = [];
  for (const { key, name, weight } of CRITERIA) {
    const checks = CHECKS[key](data);
    const fraction = clamp(checks.reduce((sum, c) => sum + c.share * c.ratio, 0));
    for (const c of checks) {
      if (c.issue && (c.ratio < 1 || c.share < 0)) {
        findings.push({ area: name, pointsLost: Math.abs(c.share * (c.share < 0 ? 1 : 1 - c.ratio)) * weight, issue: c.issue, why: c.why, fix: c.fix });
      }
    }
    criteria.push({
      key,
      name,
      max: weight,
      score: Math.round(fraction * weight * 10) / 10,
      evidence: checks.filter((c) => c.share > 0 && c.ratio > 0 && c.evidence).map((c) => c.evidence),
      issues: checks.filter((c) => c.issue && (c.ratio < 1 || c.share < 0)).map((c) => c.issue),
    });
  }
  const score = Math.round(Math.min(100, criteria.reduce((sum, c) => sum + c.score, 0)) * 10) / 10;
  return { criteria, findings, score, band: bandFor(score) };
}
