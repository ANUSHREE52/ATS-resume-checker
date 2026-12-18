import type { ReactNode } from "react";

interface Props {
  id?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Card({ id, title, subtitle, action, children, className = "" }: Props) {
  return (
    <section id={id} className={`scroll-mt-24 rounded-2xl border border-navy-100 bg-white p-6 shadow-[0_4px_20px_-12px_rgba(15,27,61,0.15)] ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-navy-950">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-navy-600">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "brand" | "warning" }) {
  const styles = {
    neutral: "bg-navy-50 text-navy-800 ring-navy-100",
    brand: "bg-brand-50 text-brand-700 ring-brand-200",
    warning: "bg-amber-50 text-warning ring-amber-200",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-navy-50 px-3 py-2.5 text-sm text-navy-600">{children}</p>;
}
