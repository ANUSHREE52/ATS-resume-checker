import { Award, Briefcase, Code2, FolderGit2, GraduationCap, Globe, Link2, Mail, MapPin, Phone, User } from "lucide-react";
import type { ReactNode } from "react";
import type { ParsedResume } from "../../types";
import { formatMonths } from "../../utils/format";
import { Card, Chip, Empty } from "./Card";

function ContactRow({ icon, value }: { icon: ReactNode; value: string | null }) {
  return (
    <li className={`flex items-center gap-2 text-sm ${value ? "text-navy-800" : "text-navy-400"}`}>
      {icon}
      <span className="truncate">{value ?? "Not found"}</span>
    </li>
  );
}

function SubHeading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900">
      <span className="text-brand-600">{icon}</span>
      {children}
    </h3>
  );
}

export function ResumeOverview({ resume }: { resume: ParsedResume }) {
  const p = resume.personal;
  const icon = "h-4 w-4 shrink-0 text-navy-400";
  return (
    <Card id="resume" title="Resume Overview" subtitle="Details extracted from your resume. Missing items are shown as not found.">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <SubHeading icon={<User className="h-4 w-4" />}>Personal information</SubHeading>
          <p className="mb-3 text-lg font-bold">{p.fullName ?? <span className="text-navy-400">Name not found</span>}</p>
          <ul className="space-y-2">
            <ContactRow icon={<Mail className={icon} aria-label="Email" />} value={p.email} />
            <ContactRow icon={<Phone className={icon} aria-label="Phone" />} value={p.phone} />
            <ContactRow icon={<MapPin className={icon} aria-label="Location" />} value={p.location} />
            <ContactRow icon={<Link2 className={icon} aria-label="LinkedIn" />} value={p.linkedin} />
            <ContactRow icon={<Code2 className={icon} aria-label="GitHub" />} value={p.github} />
            {p.portfolio && <ContactRow icon={<Globe className={icon} aria-label="Portfolio" />} value={p.portfolio} />}
          </ul>
          {resume.summary && (
            <>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-navy-400">Summary</p>
              <p className="mt-1 text-sm leading-relaxed text-navy-800">{resume.summary}</p>
            </>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div>
            <SubHeading icon={<Briefcase className="h-4 w-4" />}>
              Work experience
              {resume.totalExperienceMonths !== null && <Chip tone="brand">{formatMonths(resume.totalExperienceMonths)} total</Chip>}
            </SubHeading>
            {resume.experience.length ? (
              <ol className="space-y-4 border-l-2 border-brand-100 pl-4">
                {resume.experience.map((role, i) => (
                  <li key={i}>
                    <p className="font-semibold text-navy-900">{role.title ?? "Role"}</p>
                    <p className="text-sm text-navy-600">{[role.company, role.duration].filter(Boolean).join(" · ") || "Details not found"}</p>
                    {[...role.achievements, ...role.bullets].slice(0, 3).map((b) => (
                      <p key={b} className="mt-1 text-sm text-navy-800 before:mr-2 before:text-brand-600 before:content-['•']">{b}</p>
                    ))}
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No work experience found.</Empty>
            )}
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <SubHeading icon={<GraduationCap className="h-4 w-4" />}>Education</SubHeading>
              {resume.education.length ? (
                <ul className="space-y-3">
                  {resume.education.map((e, i) => (
                    <li key={i}>
                      <p className="text-sm font-semibold">{e.degree ?? e.institution ?? "Qualification"}</p>
                      <p className="text-sm text-navy-600">{[e.degree ? e.institution : null, e.year].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No education found.</Empty>
              )}
            </div>
            <div>
              <SubHeading icon={<Award className="h-4 w-4" />}>Certifications</SubHeading>
              {resume.certifications.length ? (
                <ul className="space-y-1.5">
                  {resume.certifications.map((c) => (
                    <li key={c} className="text-sm text-navy-800">{c}</li>
                  ))}
                </ul>
              ) : (
                <Empty>No certifications found.</Empty>
              )}
            </div>
          </div>

          <div>
            <SubHeading icon={<FolderGit2 className="h-4 w-4" />}>Projects</SubHeading>
            {resume.projects.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {resume.projects.map((proj, i) => (
                  <div key={i} className="rounded-xl border border-navy-100 p-4">
                    <p className="font-semibold">{proj.name ?? "Project"}</p>
                    {proj.description && <p className="mt-1 line-clamp-3 text-sm text-navy-600">{proj.description}</p>}
                    {proj.technologies.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {proj.technologies.map((t) => <Chip key={t}>{t}</Chip>)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty>No projects found.</Empty>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
