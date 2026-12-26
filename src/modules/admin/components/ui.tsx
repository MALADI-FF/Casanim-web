import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { withParams, type SearchParams } from "@/modules/admin/lib/params";
import { label } from "@/modules/admin/lib/format";

export function PageHeader({ eyebrow, title, subtitle, back, actions }: { eyebrow?: string; title: string; subtitle?: string; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <div className="ca-heading">
      <div>
        {back && <Link href={back.href} className="ca-back">← {back.label}</Link>}
        {eyebrow && <p className="ca-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="ca-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ca-heading-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ca-card ${className}`}>
      {title && <div className="ca-section-head"><h2 className="ca-section-title">{title}</h2>{aside}</div>}
      {children}
    </section>
  );
}

export function Stat({ label: l, value, foot, icon: Icon, href, tone }: { label: string; value: string; foot?: string; icon?: LucideIcon; href?: string; tone?: "warn" | "ok" }) {
  const body = (
    <>
      <div className="ca-stat-top"><span>{l}</span>{Icon && <span className="ca-stat-icon"><Icon size={16} /></span>}</div>
      <div className={`ca-stat-value${tone ? ` ca-tone-${tone}` : ""}`}>{value}</div>
      {foot && <div className="ca-stat-foot">{foot}</div>}
    </>
  );
  return href ? <Link href={href} className="ca-card ca-stat-link">{body}</Link> : <section className="ca-card">{body}</section>;
}

export function Pill({ value, children }: { value: unknown; children?: ReactNode }) {
  const v = String(value ?? "").toLowerCase();
  return <span className={`ca-status ${v}`}>{children ?? label(value)}</span>;
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return <div className="ca-empty"><b>{title}</b>{hint && <span>{hint}</span>}</div>;
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="ca-error" role="alert">
      <b>This data could not be loaded.</b>
      <span>{message}</span>
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return <div className={`ca-notice ca-notice-${tone}`}>{children}</div>;
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="ca-table-wrap">
      <table className="ca-table">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
      {empty && null}
    </div>
  );
}

export function KeyValues({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="ca-kv">
      {items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? "—"}</dd></div>)}
    </dl>
  );
}

export interface FilterField {
  name: string;
  label: string;
  type?: "text" | "select" | "date";
  options?: Array<[string, string]>;
  placeholder?: string;
}

/** GET form: filters live in the URL so results are linkable and server-rendered. */
export function FilterBar({ fields, sp, action }: { fields: FilterField[]; sp: SearchParams; action: string }) {
  const current = (n: string) => { const v = sp[n]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const active = fields.some((f) => current(f.name));
  return (
    <form method="get" action={action} className="ca-filters">
      {fields.map((f) => (
        <label key={f.name} className={f.type === "text" || !f.type ? "ca-filter-grow" : undefined}>
          <span>{f.label}</span>
          {f.type === "select" ? (
            <select name={f.name} defaultValue={current(f.name)}>
              <option value="">All</option>
              {f.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : (
            <input name={f.name} type={f.type === "date" ? "date" : "search"} defaultValue={current(f.name)} placeholder={f.placeholder} />
          )}
        </label>
      ))}
      <div className="ca-filter-actions">
        <button type="submit" className="ca-btn ca-btn-primary">Apply</button>
        {active && <Link href={action} className="ca-btn ca-btn-neutral">Clear</Link>}
      </div>
    </form>
  );
}

export function Pagination({ page, total, pageSize, sp, base }: { page: number; total: number; pageSize: number; sp: SearchParams; base: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return <p className="ca-pager-note">{total} record{total === 1 ? "" : "s"}</p>;
  return (
    <nav className="ca-pager" aria-label="Pagination">
      <span>Page {page} of {pages} · {total} records</span>
      <span className="ca-pager-links">
        {page > 1 ? <Link href={`${base}${withParams(sp, { page: String(page - 1) })}`}>← Previous</Link> : <span className="ca-disabled">← Previous</span>}
        {page < pages ? <Link href={`${base}${withParams(sp, { page: String(page + 1) })}`}>Next →</Link> : <span className="ca-disabled">Next →</span>}
      </span>
    </nav>
  );
}

export function Tabs({ items, current }: { items: Array<{ href: string; label: string; count?: number | null; key: string }>; current: string }) {
  return (
    <div className="ca-tabs" role="tablist">
      {items.map((t) => (
        <Link key={t.key} href={t.href} role="tab" aria-selected={t.key === current} className={t.key === current ? "is-active" : undefined}>
          {t.label}{t.count !== undefined && t.count !== null && <em>{t.count}</em>}
        </Link>
      ))}
    </div>
  );
}

/** Simple accessible SVG bar chart. Values come straight from database rows. */
export function BarChart({ data, height = 150, unit = "" }: { data: Array<{ label: string; value: number }>; height?: number; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(1, data.length);
  return (
    <figure className="ca-chart">
      <svg viewBox={`0 0 100 ${height / 3}`} preserveAspectRatio="none" role="img" aria-label="Bar chart" style={{ height }}>
        {data.map((d, i) => {
          const h = (d.value / max) * (height / 3 - 4);
          return <rect key={d.label} x={i * w + w * 0.18} y={height / 3 - h} width={w * 0.64} height={Math.max(h, d.value ? 0.6 : 0)} rx="0.8"><title>{`${d.label}: ${d.value}${unit}`}</title></rect>;
        })}
      </svg>
      <div className="ca-chart-axis">{data.map((d, i) => <span key={d.label}>{i % Math.ceil(data.length / 7) === 0 ? d.label : ""}</span>)}</div>
    </figure>
  );
}

export function Meter({ parts }: { parts: Array<{ label: string; value: number; tone: string }> }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="ca-meter" aria-hidden>{total ? parts.map((p) => <span key={p.label} className={`ca-tone-bg-${p.tone}`} style={{ width: `${(p.value / total) * 100}%` }} />) : null}</div>
      <ul className="ca-legend">{parts.map((p) => <li key={p.label}><i className={`ca-tone-bg-${p.tone}`} />{p.label}<b>{p.value}</b></li>)}</ul>
    </div>
  );
}
