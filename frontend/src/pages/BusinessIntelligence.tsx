import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { generateBusinessPriority, getBusinessPriority } from "../services/businessService";
import type { BusinessPriorityResult, CIPSResultItem } from "../types/business";
import { Badge, Callout, ChartCard, ChartGrid, Kpi, KpiRow, PageHeader, Section, StageGuide, axisProps, gridProps, palette, pct, titleCase, tooltipProps } from "../components/ui/kit";
import { guides } from "../components/ui/guides";

const LEVELS = ["immediate", "high", "medium", "monitor"] as const;
const levelColor: Record<string, string> = { immediate: palette.red, high: "#fb923c", medium: palette.amber, monitor: palette.slate };
const levelTone = { immediate: "bad", high: "bad", medium: "warn", monitor: "default" } as const;

function histogram(values: number[], bins: number, min: number, max: number) {
  const width = (max - min) / bins;
  const counts = Array.from({ length: bins }, (_, i) => ({ label: `${Math.round((min + i * width) * 100) / 100}`, from: min + i * width, count: 0 }));
  values.forEach((value) => { const index = Math.min(bins - 1, Math.max(0, Math.floor((value - min) / width))); counts[index].count += 1; });
  return counts;
}

export default function BusinessIntelligence() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const [result, setResult] = useState<BusinessPriorityResult | null>(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("cips");
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (datasetId) void getBusinessPriority(datasetId).catch(() => generateBusinessPriority(datasetId)).then(setResult).catch(() => setError("Business priority analysis is unavailable. Explain the best model first.")); }, [datasetId]);

  const items = useMemo(() => {
    const values = (result?.items ?? []).filter((item) => (filter === "all" || item.priority_level === filter) && (!search || String(item.entity_id ?? item.row_index).toLowerCase().includes(search.toLowerCase())));
    return [...values].sort((a, b) => sort === "risk" ? (b.risk_probability ?? -1) - (a.risk_probability ?? -1) : b.cips_score - a.cips_score);
  }, [filter, result, search, sort]);
  const visible = items.slice(page * 15, page * 15 + 15);

  if (error) return <main className="page"><PageHeader stage="Stage 09 · CIPS" title="Customer Priorities" /><Callout tone="warn">{error}</Callout></main>;
  if (!result) return <main className="page route-loading">Generating business priorities…</main>;
  if (result.applicability === "not_applicable") return <main className="page"><PageHeader stage="Stage 09 · CIPS" title="Customer Priorities" /><Callout tone="info" title="Not applicable">{result.warnings.join(" ")}</Callout></main>;

  const all = result.items;
  const s = result.summary;
  const counts = LEVELS.map((level) => ({ name: titleCase(level), level, value: s[`${level}_count` as const] as number })).filter((d) => d.value > 0);
  // Portfolio charts use the server-side distribution over ALL customers (the item list is only the top of the ranking).
  const dist = result.distribution;
  const risks = all.map((i) => i.risk_probability).filter((v): v is number => v !== null);
  const avgRisk = dist?.average_risk ?? risks.reduce((a, b) => a + b, 0) / Math.max(1, risks.length);
  const isPositive = (label: string) => ["yes", "1", "true"].includes(label.toLowerCase());
  const predictedPositive = dist ? Object.entries(dist.prediction_counts).filter(([label]) => isPositive(label)).reduce((a, [, n]) => a + n, 0) : all.filter((i) => isPositive(String(i.prediction))).length;
  const fromCounts = (counts: number[], max: number) => counts.map((count, i) => ({ from: (i * max) / counts.length, count, label: "" }));
  const riskHist = (dist ? fromCounts(dist.risk_histogram, 1) : histogram(risks, 20, 0, 1)).map((d) => ({ ...d, label: `${Math.round(d.from * 100)}%` }));
  const cipsHist = (dist ? fromCounts(dist.cips_histogram, 100) : histogram(all.map((i) => i.cips_score), 20, 0, 100)).map((d) => ({ ...d, label: `${Math.round(d.from)}` }));
  const scatterPoints = dist?.scatter ?? all.filter((i) => i.risk_probability !== null && typeof i.signals.business_value === "number").map((i) => ({ x: i.signals.business_value, y: i.risk_probability as number, level: i.priority_level, id: i.entity_id ?? `Row ${i.row_index}` }));
  const scatter = LEVELS.map((level) => ({ level, points: scatterPoints.filter((p) => p.level === level) }));
  const weights = Object.entries(result.effective_weights).map(([name, value]) => ({ name: titleCase(name), value }));
  const topItem: CIPSResultItem | undefined = [...all].sort((a, b) => b.cips_score - a.cips_score)[0];
  const valueSource = result.signal_mapping.find((m) => m.signal === "business_value")?.source_column;
  const urgent = (s.immediate_count ?? 0) + (s.high_count ?? 0);

  function exportCsv() {
    const rows = [["Entity", "Prediction", "Risk", "CIPS", "Priority", "Reason", "Action"], ...items.map((i) => [i.entity_id ?? `Row ${i.row_index}`, i.prediction, i.risk_probability, i.cips_score, i.priority_level, i.top_reasons[0], i.recommended_action])];
    const blob = new Blob([rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "awof-priorities.csv"; link.click(); URL.revokeObjectURL(link.href);
  }

  return (
    <main className="page business-page">
      <PageHeader stage="Stage 09 · CIPS" title="Customer Priorities"
        subtitle={`${s.entities_scored.toLocaleString()} customers ranked by predicted risk${valueSource ? ` and business value (${valueSource})` : ""}.`}
        aside={<Badge tone={result.applicability === "applicable" ? "good" : "warn"}>{titleCase(result.applicability)}</Badge>} />
      <StageGuide guide={guides.business} />

      <KpiRow>
        <Kpi label="Customers scored" value={s.entities_scored.toLocaleString()} />
        <Kpi label="Act now (immediate + high)" value={urgent.toLocaleString()} hint={pct(urgent / Math.max(1, s.entities_scored))} tone="bad" />
        <Kpi label="Medium" value={s.medium_count.toLocaleString()} tone="warn" />
        <Kpi label="Monitor" value={s.monitor_count.toLocaleString()} />
        <Kpi label="Predicted churners" value={predictedPositive.toLocaleString()} hint={`avg risk ${pct(avgRisk)}`} tone="info" />
      </KpiRow>

      {topItem && (
        <section className="ui-hero-card">
          <div>
            <p className="ui-kicker">Highest priority customer</p>
            <h2>{topItem.entity_id ?? `Row ${topItem.row_index}`}</h2>
            <p>{topItem.top_reasons.join(" · ")}</p>
            <p className="ui-hero-line"><b>Recommended action:</b> {topItem.recommended_action}</p>
          </div>
          <KpiRow>
            <Kpi label="CIPS score" value={topItem.cips_score.toFixed(1)} hint="out of 100" tone="bad" />
            <Kpi label="Churn risk" value={pct(topItem.risk_probability)} tone="bad" />
            <Kpi label="Business value" value={pct(topItem.signals.business_value)} hint="relative to all customers" tone="info" />
            <Kpi label="Priority" value={titleCase(topItem.priority_level)} />
          </KpiRow>
        </section>
      )}

      <Section kicker="Portfolio view" title="Where the risk sits" description="Each chart uses every scored customer.">
        <ChartGrid>
          <ChartCard title="Priority levels" subtitle="Share of customers in each action band"
            insight={`${pct(urgent / Math.max(1, s.entities_scored))} of customers need action now; the rest can be monitored or handled by standard campaigns.`}>
            <ResponsiveContainer>
              <PieChart>
                <Pie isAnimationActive={false} data={counts} dataKey="value" nameKey="name" innerRadius="50%" outerRadius="78%" paddingAngle={2} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {counts.map((d) => <Cell key={d.level} fill={levelColor[d.level]} stroke="none" />)}
                </Pie>
                <Tooltip {...tooltipProps} formatter={(v: number) => v.toLocaleString()} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Predicted churn-risk distribution" subtitle="Number of customers per 5% risk band"
            insight="Most customers sit at low risk. The right-hand tail is the group the retention team should focus on.">
            <ResponsiveContainer>
              <BarChart data={riskHist} margin={{ top: 22, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid {...gridProps} vertical={false} />
                <XAxis dataKey="label" {...axisProps} interval={3} />
                <YAxis {...axisProps} />
                <Tooltip {...tooltipProps} labelFormatter={(l) => `Risk from ${l}`} />
                <ReferenceLine x="50%" stroke={palette.red} strokeDasharray="4 4" label={{ value: "0.5 threshold", fill: palette.red, fontSize: 11, position: "top" }} />
                <Bar isAnimationActive={false} dataKey="count" radius={[4, 4, 0, 0]}>{riskHist.map((d) => <Cell key={d.label} fill={d.from >= 0.5 ? palette.red : palette.primary} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard wide title="Risk vs business value" height={380} subtitle="Each dot is a customer (evenly sampled). Top-right = high risk and high value, so act first."
            insight="Customers in the top-right quadrant are both likely to leave and valuable. CIPS ranks them highest, which is where retention budget has the biggest return.">
            <ResponsiveContainer>
              <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid {...gridProps} />
                <XAxis type="number" dataKey="x" domain={[0, 1]} {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} label={{ value: "Business value (relative)", position: "insideBottom", offset: -8, fill: palette.axis, fontSize: 12 }} />
                <YAxis type="number" dataKey="y" domain={[0, 1]} {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} label={{ value: "Churn risk", angle: -90, position: "insideLeft", fill: palette.axis, fontSize: 12 }} />
                <ZAxis range={[18, 18]} />
                <ReferenceLine x={0.5} stroke={palette.slate} strokeDasharray="4 4" />
                <ReferenceLine y={0.5} stroke={palette.slate} strokeDasharray="4 4" />
                <Tooltip {...tooltipProps} formatter={(v: number, n: string) => n === "x" || n === "y" ? pct(v) : v} />
                <Legend wrapperStyle={{ fontSize: 12 }} verticalAlign="top" />
                {scatter.map((group) => group.points.length > 0 && <Scatter isAnimationActive={false} key={group.level} name={titleCase(group.level)} data={group.points} fill={levelColor[group.level]} fillOpacity={0.75} />)}
              </ScatterChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="CIPS score distribution" subtitle="0–100, higher = contact sooner">
            <ResponsiveContainer>
              <BarChart data={cipsHist} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid {...gridProps} vertical={false} />
                <XAxis dataKey="label" {...axisProps} interval={3} />
                <YAxis {...axisProps} />
                <Tooltip {...tooltipProps} labelFormatter={(l) => `CIPS from ${l}`} />
                <Bar isAnimationActive={false} dataKey="count" fill={palette.violet} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="How CIPS is weighted" subtitle="Weights are normalised over the signals found in this dataset"
            insight={s.signals_missing.length ? `Signals not found in this dataset (${s.signals_missing.map(titleCase).join(", ")}) were dropped and the remaining weights re-normalised.` : "All business signals were available."}>
            <ResponsiveContainer>
              <BarChart data={weights} layout="vertical" margin={{ top: 8, right: 24, left: 12, bottom: 0 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                <YAxis type="category" dataKey="name" {...axisProps} width={120} />
                <Tooltip {...tooltipProps} formatter={(v: number) => pct(v)} />
                <Bar isAnimationActive={false} dataKey="value" fill={palette.teal} radius={[0, 6, 6, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </ChartGrid>
      </Section>

      <Section kicker="Action list" title="Prioritised customers" description={`Top ${all.length.toLocaleString()} customers by CIPS · ${items.length.toLocaleString()} match the current filter.`}
        aside={<div className="table-tools-v2">
          <input className="ui-select" placeholder="Search customer ID" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
          <select className="ui-select" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }}><option value="all">All priorities</option>{LEVELS.map((v) => <option key={v} value={v}>{titleCase(v)}</option>)}</select>
          <select className="ui-select" value={sort} onChange={(e) => setSort(e.target.value)}><option value="cips">Sort by CIPS</option><option value="risk">Sort by risk</option></select>
          <button type="button" className="ui-secondary" onClick={exportCsv}>Export CSV</button>
        </div>}>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead><tr><th>Customer</th><th>Prediction</th><th>Risk</th><th>Value</th><th>CIPS</th><th>Priority</th><th>Main reason</th><th>Recommended action</th></tr></thead>
            <tbody>{visible.map((item) => (
              <tr key={item.row_index}>
                <th>{item.entity_id ?? `Row ${item.row_index}`}</th>
                <td>{String(item.prediction)}</td>
                <td><div className="risk-cell"><span style={{ width: `${(item.risk_probability ?? 0) * 100}%`, background: (item.risk_probability ?? 0) >= 0.5 ? palette.red : palette.primary }} /><em>{pct(item.risk_probability, 0)}</em></div></td>
                <td>{pct(item.signals.business_value, 0)}</td>
                <td><b>{item.cips_score.toFixed(1)}</b></td>
                <td><Badge tone={levelTone[item.priority_level]}>{titleCase(item.priority_level)}</Badge></td>
                <td className="ui-small">{item.top_reasons[0]}</td>
                <td className="ui-small">{item.recommended_action}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
        <div className="pagination"><button type="button" className="ui-secondary" disabled={page === 0} onClick={() => setPage((v) => v - 1)}>← Previous</button><span>Page {page + 1} of {Math.max(1, Math.ceil(items.length / 15))}</span><button type="button" className="ui-secondary" disabled={(page + 1) * 15 >= items.length} onClick={() => setPage((v) => v + 1)}>Next →</button></div>
      </Section>

      {result.warnings.map((w) => <Callout tone="warn" key={w}>{w}</Callout>)}
      <div className="ui-actions"><Link className="primary-link" to={`/datasets/${datasetId}/research`}>Run research comparison →</Link></div>
    </main>
  );
}
