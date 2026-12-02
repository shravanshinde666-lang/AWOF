/* Shared UI kit: page headers, sections, KPI tiles, chart cards and the chart theme. */
import type { ReactNode } from "react";

/* ---------- formatting helpers ---------- */
export const pct = (value: unknown, digits = 1) =>
  typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(digits)}%` : "—";
export const num = (value: unknown, digits = 3) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";
export const int = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(value).toLocaleString() : "—";
export const titleCase = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

/* ---------- brand tokens ----------
 * Palette: #010736 · #0D1C42 · #22396F · #FCF1D0. Every other tone is a darker variant
 * (gold from the cream, crimson for risk). Graphite #383A3F replaces black outside text. */
export const brand = {
  midnight: "#010736",
  ink: "#0D1C42",
  navy: "#22396F",
  cream: "#FCF1D0",
  gold: "#9A7A26",
  crimson: "#7A2230",
  steel: "#5A6B92",
  mist: "#A9B2C7",
  graphite: "#383A3F",
};

/* Legacy keys kept so every chart picks up the new palette without renaming call sites. */
export const palette = {
  primary: brand.navy,
  teal: brand.ink,
  green: brand.navy,
  amber: brand.gold,
  red: brand.crimson,
  violet: brand.midnight,
  sky: brand.steel,
  slate: brand.mist,
  grid: "rgba(56, 58, 63, 0.10)",
  axis: brand.graphite,
  label: "#000000",
};
export const series = [brand.navy, brand.gold, brand.midnight, brand.crimson, brand.steel, brand.graphite, brand.mist];
export const axisProps = {
  stroke: "rgba(56, 58, 63, 0.25)",
  tick: { fill: "#000000", fontSize: 11.5, fontFamily: "IBM Plex Sans, sans-serif" },
  tickLine: false,
} as const;
export const gridProps = { stroke: palette.grid, strokeDasharray: "2 4" } as const;
export const tooltipProps = {
  contentStyle: {
    background: "#FFFAFA",
    border: "1px solid rgba(56, 58, 63, 0.16)",
    borderRadius: 8,
    color: "#000000",
    fontSize: 12.5,
    fontFamily: "IBM Plex Sans, sans-serif",
    boxShadow: "0 8px 24px rgba(56, 58, 63, 0.10)",
    padding: "8px 12px",
  },
  labelStyle: { color: "#000000", fontWeight: 600, marginBottom: 4 },
  itemStyle: { color: "#000000", padding: 0 },
  cursor: { fill: "rgba(34, 57, 111, 0.06)" },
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

export function Section({ kicker, title, aside, children }: { kicker?: string; title: string; description?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="ui-section">
      <div className="ui-section-head">
        <div>
          {kicker && <p className="ui-kicker">{kicker}</p>}
          <h2>{title}</h2>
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
      {insight && <p className="ui-insight">{insight}</p>}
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
