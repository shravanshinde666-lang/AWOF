import { AxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Loading from "../components/common/Loading";
import { generateCapabilities, getCapabilities } from "../services/capabilityService";
import type { ACSAResult, CapabilityResult } from "../types/capability";
import { Badge, Callout, ChartCard, ChartGrid, Kpi, KpiRow, PageHeader, Section, StageGuide, axisProps, gridProps, palette, pct, titleCase, tooltipProps } from "../components/ui/kit";
import { guides } from "../components/ui/guides";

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
  if (loading) return <main className="page"><Loading message="Running capability analysis…" /></main>;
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
      <Link className="back-link" to={`/datasets/${datasetId}/configure`}>← Configure analysis</Link>
      <PageHeader stage={`Stage 03 · ACSA · ${result.algorithm_version}`} title="Capability Analysis"
        subtitle={<>Objective: <b>{result.business_objective.label}</b> · Problem type: <b>{titleCase(result.problem_type)}</b></>}
        aside={<Badge tone="info">{result.summary.total_capabilities} capabilities scored</Badge>} />
      <StageGuide guide={guides.capabilities} />

      <KpiRow>
        <Kpi label="Run" value={result.summary.run_count} hint="required for this dataset" tone="good" />
        <Kpi label="Optional" value={result.summary.optional_count} hint="context-dependent" tone="warn" />
        <Kpi label="Skip" value={skipped} hint="not needed, saves time" />
        <Kpi label="Work avoided" value={pct(skipped / Math.max(1, result.summary.total_capabilities), 0)} hint="vs a fixed 'run everything' pipeline" tone="info" />
      </KpiRow>

      <Section kicker="Decisions" title="What AWOF decided to run" description={`Score ≥ ${pct(run, 0)} → RUN · ${pct(optional, 0)}–${pct(run, 0)} → OPTIONAL · below ${pct(optional, 0)} → SKIP`}>
        <ChartGrid>
          <ChartCard title="Capability scores" subtitle="Sorted from most to least needed. Dashed lines are the decision thresholds." height={480}
            insight={`${sorted[0]?.label} scored highest (${pct(sorted[0]?.score, 0)}). Skipped capabilities had no supporting evidence in the data profile.`}>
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
          <ChartCard title="Decision split" subtitle="How many of the capabilities run, are optional, or are skipped" height={480}
            insight="Every skipped capability is work a fixed pipeline would have done for no benefit on this dataset.">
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

      <Section kicker="Evidence" title="Why each decision was made" description="Every score is backed by signals measured in the dataset profile."
        aside={<div className="ui-segmented">{(["all", "run", "optional", "skip"] as const).map((value) => <button type="button" key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{titleCase(value)}</button>)}</div>}>
        {categories.map(([category, items]) => visible(items).length > 0 && (
          <div key={category} className="cap-group">
            <h3>{titleCase(category)}</h3>
            <div className="cap-grid">
              {visible(items).map((item) => (
                <article className={`cap-card ${item.decision}`} key={item.id}>
                  <div className="cap-head"><h4>{item.label}</h4><Badge tone={decisionTone[item.decision]}>{item.decision.toUpperCase()} · {pct(item.score, 0)}</Badge></div>
                  <div className="cap-bar"><span style={{ width: `${item.score * 100}%`, background: decisionColor[item.decision] }} /></div>
                  <p>{item.description}</p>
                  <p className="cap-reason">{item.reasons[0]}</p>
                  <details>
                    <summary>Show signals</summary>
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
        <button type="button" onClick={() => datasetId && navigate(`/datasets/${datasetId}/workflow`)}>Generate adaptive workflow →</button>
      </div>
    </main>
  );
}
