/* Shared UI kit: consistent page headers, stage guides, KPI tiles and chart cards.
 * Every stage page uses these so layout, spacing and explanations look the same everywhere. */
import { useState, type ReactNode } from "react";

/* ---------- formatting helpers ---------- */
export const pct = (value: unknown, digits = 1) =>
  typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(digits)}%` : "—";
export const num = (value: unknown, digits = 3) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";
export const int = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(value).toLocaleString() : "—";
export const titleCase = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

/* ---------- chart theme (shared by every Recharts chart) ---------- */
export const palette = {
  primary: "#818cf8",
  teal: "#2dd4bf",
  green: "#34d399",
  amber: "#fbbf24",
  red: "#f87171",
  violet: "#c084fc",
  sky: "#38bdf8",
  slate: "#64748b",
  grid: "#262c3a",
  axis: "#94a3b8",
};
export const series = [palette.primary, palette.teal, palette.amber, palette.violet, palette.sky, palette.red, palette.green];
export const axisProps = { stroke: palette.axis, tick: { fill: palette.axis, fontSize: 12 }, tickLine: false } as const;
export const gridProps = { stroke: palette.grid, strokeDasharray: "3 3" } as const;
export const tooltipProps = {
  contentStyle: { background: "#0f131c", border: "1px solid #2d3446", borderRadius: 10, color: "#e2e8f0", fontSize: 13 },
  labelStyle: { color: "#f8fafc", fontWeight: 700 },
  itemStyle: { color: "#cbd5e1" },
  cursor: { fill: "rgb(129 140 248 / 8%)" },
} as const;

/* ---------- layout components ---------- */
export function PageHeader({ stage, title, subtitle, aside }: { stage: string; title: string; subtitle?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="ui-page-header">
      <div>
        <p className="ui-stage">{stage}</p>
        <h1>{title}</h1>
        {subtitle && <p className="ui-subtitle">{subtitle}</p>}
      </div>
      {aside && <div className="ui-header-aside">{aside}</div>}
    </header>
  );
}

export interface GuideContent { what: ReactNode; why: ReactNode; read: ReactNode; concepts?: string[] }

/** "What happens / Why it matters / How to read it" panel shown at the top of every stage. */
export function StageGuide({ guide }: { guide: GuideContent }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={open ? "ui-guide open" : "ui-guide"}>
      <button type="button" className="ui-guide-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span>ⓘ About this stage</span><span>{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="ui-guide-body">
          <div><h4>What happens here</h4><p>{guide.what}</p></div>
          <div><h4>Why it matters</h4><p>{guide.why}</p></div>
          <div><h4>How to read it</h4><p>{guide.read}</p></div>
          {guide.concepts && guide.concepts.length > 0 && (
            <div className="ui-concepts">{guide.concepts.map((concept) => <span key={concept}>{concept}</span>)}</div>
          )}
        </div>
      )}
    </section>
  );
}

export function Section({ kicker, title, description, aside, children }: { kicker?: string; title: string; description?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="ui-section">
      <div className="ui-section-head">
        <div>
          {kicker && <p className="ui-kicker">{kicker}</p>}
          <h2>{title}</h2>
          {description && <p className="ui-section-desc">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export type Tone = "default" | "good" | "warn" | "bad" | "info";
export function Kpi({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  return (
    <article className={`ui-kpi ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </article>
  );
}
export const KpiRow = ({ children }: { children: ReactNode }) => <div className="ui-kpi-row">{children}</div>;

export function ChartCard({ title, subtitle, insight, children, wide = false, height = 300 }: { title: string; subtitle?: ReactNode; insight?: ReactNode; children: ReactNode; wide?: boolean; height?: number }) {
  return (
    <article className={wide ? "ui-chart wide" : "ui-chart"}>
      <header><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</header>
      <div className="ui-chart-body" style={{ height }}>{children}</div>
      {insight && <p className="ui-insight"><b>Insight</b><span>{insight}</span></p>}
    </article>
  );
}
export const ChartGrid = ({ children }: { children: ReactNode }) => <div className="ui-chart-grid">{children}</div>;

export function Callout({ tone = "info", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return <div className={`ui-callout ${tone}`}>{title && <strong>{title}</strong>}<div>{children}</div></div>;
}

export function Badge({ tone = "default", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`ui-badge ${tone}`}>{children}</span>;
}
