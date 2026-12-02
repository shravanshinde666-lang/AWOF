import { AxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Loading from "../components/common/Loading";
import { generateCapabilities, getCapabilities } from "../services/capabilityService";
import type { ACSAResult, CapabilityResult } from "../types/capability";
import { Badge, Callout, ChartCard, ChartGrid, Kpi, KpiRow, PageHeader, Section, axisProps, gridProps, palette, pct, titleCase, tooltipProps } from "../components/ui/kit";
import { Icon } from "../components/ui/Icon";

const message = (cause: unknown) => cause instanceof AxiosError ? ((cause.response?.data as { error?: string } | undefined)?.error ?? "Capability analysis failed.") : "Capability analysis failed.";
const decisionColor = { run: palette.green, optional: palette.amber, skip: palette.slate } as const;
const decisionTone = { run: "good", optional: "warn", skip: "default" } as const;

export default function CapabilityScores() {
  const navigate = useNavigate();
  const { datasetId } = useParams<{ datasetId: string }>();
  const [result, setResult] = useState<ACSAResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | CapabilityResult["decision"]>("all");

  useEffect(() => {
    if (!datasetId) return;
    getCapabilities(datasetId).then(setResult).catch(() => generateCapabilities(datasetId).then(setResult)).catch((cause) => setError(message(cause))).finally(() => setLoading(false));
  }, [datasetId]);

  const sorted = useMemo(() => [...(result?.capabilities ?? [])].sort((a, b) => b.score - a.score), [result]);
  if (loading) return <main className="page"><Loading /></main>;
  if (error || !result) return <main className="page"><Callout tone="bad">{error ?? "No capability result is available."}</Callout></main>;

  const run = result.thresholds.run ?? 0.6;
  const optional = result.thresholds.optional ?? 0.3;
  const barData = sorted.map((c) => ({ name: c.label, score: c.score, decision: c.decision }));
  const pieData = [
    { name: "Run", value: result.summary.run_count, color: palette.green },
    { name: "Optional", value: result.summary.optional_count, color: palette.amber },
    { name: "Skip", value: result.summary.skip_count, color: palette.slate },
  ];
  const categories = Object.entries(sorted.reduce<Record<string, CapabilityResult[]>>((groups, item) => { (groups[item.category] ??= []).push(item); return groups; }, {}));
  const visible = (items: CapabilityResult[]) => items.filter((item) => filter === "all" || item.decision === filter);
  const skipped = result.summary.skip_count;

  return (
    <main className="page capability-page">
      <PageHeader stage={`Stage 03 · ${result.algorithm_version}`} title="Capability analysis"
        subtitle={<>Objective: <b>{result.business_objective.label}</b> · Problem type: <b>{titleCase(result.problem_type)}</b></>}
        aside={<Badge tone="info">{result.summary.total_capabilities} scored</Badge>} />

      <KpiRow>
        <Kpi label="Run" value={result.summary.run_count} tone="good" />
        <Kpi label="Optional" value={result.summary.optional_count} tone="warn" />
        <Kpi label="Skip" value={skipped} />
        <Kpi label="Work avoided" value={pct(skipped / Math.max(1, result.summary.total_capabilities), 0)} hint="vs fixed pipeline" tone="info" />
      </KpiRow>

      <Section kicker="Decisions" title="Capability scores" aside={<Badge>Run ≥ {pct(run, 0)} · Optional ≥ {pct(optional, 0)}</Badge>}>
        <ChartGrid>
          <ChartCard title="Score by capability" height={480}>
            <ResponsiveContainer>
              <BarChart data={barData} layout="vertical" margin={{ top: 4, right: 24, left: 12, bottom: 0 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                <YAxis type="category" dataKey="name" {...axisProps} width={170} interval={0} fontSize={12} />
                <Tooltip {...tooltipProps} formatter={(v: number) => pct(v, 0)} />
                <ReferenceLine x={run} stroke={palette.green} strokeDasharray="4 4" />
                <ReferenceLine x={optional} stroke={palette.amber} strokeDasharray="4 4" />
                <Bar isAnimationActive={false} dataKey="score" radius={[0, 6, 6, 0]} barSize={18}>
                  {barData.map((d) => <Cell key={d.name} fill={decisionColor[d.decision]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Decision split" height={480}>
            <ResponsiveContainer>
              <PieChart>
                <Pie isAnimationActive={false} data={pieData} dataKey="value" nameKey="name" innerRadius="52%" outerRadius="78%" paddingAngle={3}
                  label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                  {pieData.map((d) => <Cell key={d.name} fill={d.color} stroke="none" />)}
                </Pie>
                <Tooltip {...tooltipProps} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </ChartGrid>
      </Section>

      <Section kicker="Evidence" title="Decision evidence"
        aside={<div className="ui-segmented">{(["all", "run", "optional", "skip"] as const).map((value) => <button type="button" key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{titleCase(value)}</button>)}</div>}>
        {categories.map(([category, items]) => visible(items).length > 0 && (
          <div key={category} className="cap-group">
            <h3>{titleCase(category)}</h3>
            <div className="cap-grid">
              {visible(items).map((item) => (
                <article className={`cap-card ${item.decision}`} key={item.id}>
                  <div className="cap-head"><h4>{item.label}</h4><Badge tone={decisionTone[item.decision]}>{titleCase(item.decision)} · {pct(item.score, 0)}</Badge></div>
                  <div className="cap-bar"><span style={{ width: `${item.score * 100}%`, background: decisionColor[item.decision] }} /></div>
                  <p>{item.description}</p>
                  <p className="cap-reason">{item.reasons[0]}</p>
                  <details>
                    <summary>Signals</summary>
                    <ul>{item.reasons.slice(1).map((reason) => <li key={reason}>{reason}</li>)}
                      {Object.entries(item.signals).map(([key, value]) => <li key={key}><b>{titleCase(key)}:</b> {value == null ? "—" : String(value)}</li>)}</ul>
                  </details>
                </article>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <div className="ui-actions">
        <button type="button" onClick={() => datasetId && navigate(`/datasets/${datasetId}/workflow`)}>Generate workflow<Icon name="arrowRight" size={16} /></button>
      </div>
    </main>
  );
}
