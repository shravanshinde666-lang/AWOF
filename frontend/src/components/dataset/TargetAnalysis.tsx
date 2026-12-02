import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { VisualInsights } from "../../services/profileService";
import type { DatasetProfile } from "../../types/profile";
import { Badge, Callout, ChartCard, ChartGrid, Section, axisProps, gridProps, num, palette, series, tooltipProps } from "../ui/kit";

const fmtP = (p?: number) => p === undefined ? "—" : p < 0.0001 ? p.toExponential(1) : p.toFixed(4);

/* Target balance, churn-driver ranking, per-category churn rates, hypothesis tests and numeric histograms. */
export default function TargetAnalysis({ profile, insights }: { profile: DatasetProfile; insights: VisualInsights | null }) {
  const rates = insights?.category_target_rates ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const numeric = Object.entries(profile.columns).filter(([, c]) => c.numeric_statistics && c.distribution?.histogram?.counts?.length && !c.type_info.is_identifier_candidate);

  const histograms = (
    <Section kicker="Distributions" title="Numeric features">
      <ChartGrid>
        {numeric.slice(0, 6).map(([column, c]) => {
          const h = c.distribution!.histogram!;
          const data = h.counts.map((count, i) => ({ bin: h.bin_edges[i], label: num(h.bin_edges[i], h.bin_edges[h.bin_edges.length - 1] > 100 ? 0 : 1), count }));
          const s = c.numeric_statistics!;
          const nearest = (value: number) => data.reduce((best, d) => Math.abs(d.bin - value) < Math.abs(best.bin - value) ? d : best, data[0]).label;
          const skew = typeof s.skewness === "number" ? s.skewness : null;
          return (
            <ChartCard key={column} title={column} subtitle={`${(c.distribution?.distribution_shape ?? "").replaceAll("_", " ").replace(" candidate", "")} · mean ${num(s.mean, 2)} · median ${num(s.median, 2)} · std ${num(s.standard_deviation, 2)}`}
              >
              <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }} barCategoryGap={1}>
                  <CartesianGrid {...gridProps} vertical={false} />
                  <XAxis dataKey="label" {...axisProps} interval={Math.max(0, Math.ceil(data.length / 6) - 1)} />
                  <YAxis {...axisProps} />
                  <Tooltip {...tooltipProps} labelFormatter={(l) => `${column} ≥ ${l}`} />
                  <Bar isAnimationActive={false} dataKey="count" fill={palette.primary} />
                  {typeof s.mean === "number" && <ReferenceLine x={nearest(s.mean)} stroke={palette.amber} strokeDasharray="5 4" />}
                  {typeof s.median === "number" && <ReferenceLine x={nearest(s.median)} stroke={palette.teal} strokeDasharray="2 3" />}
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          );
        })}
      </ChartGrid>
    </Section>
  );

  if (!insights?.target || !rates.length) {
    return <>{histograms}<Callout tone="info">No target configured.</Callout></>;
  }

  const positive = insights.positive_class ?? "positive";
  const target = insights.target;
  const overall = insights.target_distribution.find((d) => d.label === positive)?.percentage ?? 0;
  const current = rates.find((r) => r.feature === selected) ?? rates[0];
  const categoryData = [...current.values].sort((a, b) => b.rate - a.rate);
  const ranking = rates.map((r) => ({ feature: r.feature, v: r.cramers_v ?? (r.spread ?? 0) / 100, significant: (r.p_value ?? 0) < 0.05 }));
  const notSignificant = rates.filter((r) => r.p_value !== undefined && r.p_value >= 0.05).map((r) => r.feature);
  const top3 = rates.slice(0, 3).map((r) => r.feature).join(", ");
  const donut = insights.target_distribution.map((d, i) => ({ ...d, color: d.label === positive ? palette.red : series[i % series.length] }));
  const highest = categoryData[0];
  const lowest = categoryData[categoryData.length - 1];

  return (
    <>
      <Section kicker="Target analysis" title={`${target} = ${positive}`} aside={<Badge tone="info">Overall rate {overall.toFixed(1)}%</Badge>}>
        <ChartGrid>
          <ChartCard title="Class balance" subtitle={target} height={280}>
            <ResponsiveContainer>
              <PieChart>
                <Pie isAnimationActive={false} data={donut} dataKey="count" nameKey="label" innerRadius="55%" outerRadius="80%" paddingAngle={2} label={({ label, percentage }) => `${label}: ${percentage.toFixed(1)}%`}>
                  {donut.map((d) => <Cell key={d.label} fill={d.color} stroke="none" />)}
                </Pie>
                <Tooltip {...tooltipProps} formatter={(v: number) => v.toLocaleString()} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Driver strength" subtitle="Cramér's V · muted = p ≥ 0.05" height={Math.max(280, ranking.length * 24)}
            insight={<>Strongest drivers: <b>{top3}</b>.{notSignificant.length ? <> No significant link: <b>{notSignificant.join(", ")}</b>.</> : null}</>}>
            <ResponsiveContainer>
              <BarChart data={ranking} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" {...axisProps} domain={[0, "auto"]} tickFormatter={(v) => Number(v).toFixed(2)} />
                <YAxis type="category" dataKey="feature" {...axisProps} width={130} interval={0} fontSize={12} />
                <Tooltip {...tooltipProps} formatter={(v: number) => v.toFixed(3)} />
                <Bar isAnimationActive={false} dataKey="v" name="Cramér's V" radius={[0, 6, 6, 0]} barSize={14}>
                  {ranking.map((d) => <Cell key={d.feature} fill={d.significant ? palette.primary : palette.slate} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard wide title={`${target} rate by ${current.feature}`} height={300}
            insight={highest && lowest ? <><b>{current.feature} = {highest.category}</b> has a {highest.rate.toFixed(1)}% {target} rate, against {lowest.rate.toFixed(1)}% for <b>{lowest.category}</b> ({(highest.rate / Math.max(0.1, lowest.rate)).toFixed(1)}× higher). χ² p-value = {fmtP(current.p_value)}.</> : undefined}>
            <ResponsiveContainer>
              <BarChart data={categoryData} margin={{ top: 16, right: 16, left: -8, bottom: 0 }}>
                <CartesianGrid {...gridProps} vertical={false} />
                <XAxis dataKey="category" {...axisProps} interval={0} />
                <YAxis {...axisProps} tickFormatter={(v) => `${v}%`} />
                <Tooltip {...tooltipProps} formatter={(v: number, _n, p) => [`${v.toFixed(1)}% (${(p?.payload?.count ?? 0).toLocaleString()} customers)`, `${target} rate`]} />
                <ReferenceLine y={overall} stroke={palette.axis} strokeDasharray="5 5" label={{ value: `overall ${overall.toFixed(1)}%`, fill: palette.label, fontSize: 11, position: "insideTopRight" }} />
                <Bar isAnimationActive={false} dataKey="rate" radius={[6, 6, 0, 0]} maxBarSize={90} label={{ position: "top", fill: "#000000", fontSize: 12, formatter: (v: number) => `${v.toFixed(0)}%` }}>
                  {categoryData.map((d) => <Cell key={d.category} fill={d.rate > overall ? palette.red : palette.teal} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </ChartGrid>
        <div className="ui-segmented feature-picker">{rates.map((r) => <button type="button" key={r.feature} className={r.feature === current.feature ? "active" : ""} onClick={() => setSelected(r.feature)}>{r.feature}</button>)}</div>
      </Section>

      <Section kicker="Statistical inference" title="Hypothesis tests" aside={<Badge>α = 0.05</Badge>}>
        <div className="ui-stack">
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead><tr><th>Categorical feature</th><th>χ²</th><th>dof</th><th>p-value</th><th>Cramér's V</th><th>Decision</th></tr></thead>
              <tbody>{rates.map((r) => (
                <tr key={r.feature}><th>{r.feature}</th><td>{num(r.chi2, 1)}</td><td>{r.dof ?? "—"}</td><td>{fmtP(r.p_value)}</td><td>{num(r.cramers_v, 3)}</td>
                  <td>{r.p_value === undefined ? "—" : r.p_value < 0.05 ? <Badge tone="good">Reject H₀</Badge> : <Badge>Fail to reject</Badge>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div>
            {(insights.numeric_target_comparison ?? []).length > 0 && (
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead><tr><th>Numeric feature</th><th>Median ({positive})</th><th>Median (other)</th><th>Mann-Whitney p</th><th>Decision</th></tr></thead>
                  <tbody>{(insights.numeric_target_comparison ?? []).map((r) => (
                    <tr key={r.feature}><th>{r.feature}</th><td>{num(r.positive_median, 2)}</td><td>{num(r.negative_median, 2)}</td><td>{fmtP(r.p_value)}</td>
                      <td>{r.p_value < 0.05 ? <Badge tone="good">Significant</Badge> : <Badge>Not significant</Badge>}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Section>
      {histograms}
    </>
  );
}
