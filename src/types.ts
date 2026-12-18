export interface PersonalInfo {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
}

export interface WorkExperience {
  title: string | null;
  company: string | null;
  duration: string | null;
  start: string | null;
  end: string | null;
  bullets: string[];
  achievements: string[]; // bullets that contain measurable results
}

export interface Education {
  institution: string | null;
  degree: string | null;
  year: string | null;
}

export interface Project {
  name: string | null;
  description: string | null;
  technologies: string[];
  bullets: string[];
}

export type SkillCategory =
  | "languages"
  | "frameworks"
  | "databases"
  | "cloud"
  | "aiMl"
  | "tools"
  | "other";

export type Skills = Record<SkillCategory, string[]>;

export interface ParsedResume {
  personal: PersonalInfo;
  summary: string | null;
  experience: WorkExperience[];
  education: Education[];
  skills: Skills;
  projects: Project[];
  certifications: string[];
  totalExperienceMonths: number | null;
  sections: string[];
}

export interface KeywordAnalysis {
  strongKeywords: string[]; // skills shown in experience/project context
  listedOnly: string[];
  actionVerbs: string[];
  weakPhrases: string[];
  stuffed: { term: string; count: number }[];
  bulletCount: number;
  bulletsWithVerbs: number;
  bulletsWithMetrics: number;
}

export interface Criterion {
  key: string;
  name: string;
  score: number;
  max: number;
  evidence: string[];
  issues: string[];
}

export interface Suggestion {
  priority: "critical" | "medium" | "optional";
  area: string;
  issue: string;
  why: string;
  fix: string;
}

export type Band = "Excellent" | "Good" | "Needs Improvement" | "Poor";

export interface ValidationResult {
  confidence: number;
  explanation: string;
  aiUsed: boolean;
}

export interface AnalysisResult {
  fileName: string;
  wordCount: number;
  pageCount: number;
  model: string;
  validation: ValidationResult;
  resume: ParsedResume;
  keywords: KeywordAnalysis;
  criteria: Criterion[];
  score: number;
  band: Band;
  assessment: string;
  suggestions: Suggestion[];
  warnings: string[];
  durationSeconds: number;
}

export type StageId = "extract" | "validate" | "parse" | "keywords" | "score" | "recommend";

export interface Stage {
  id: StageId;
  label: string;
}
