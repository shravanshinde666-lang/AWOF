import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getRecommendations, getTrainingJob, recommendModels, startTrainingJob } from "../services/modelService";
import type { AMRAResult, ModelRecommendation, TrainingJobStatus } from "../types/model";
import { Badge, Callout, ChartCard, ChartGrid, Kpi, KpiRow, PageHeader, Section, StageGuide, axisProps, gridProps, palette, pct, titleCase, tooltipProps } from "../components/ui/kit";
import { guides } from "../components/ui/guides";

const SIGNAL_LABELS: Record<string, string> = {
  row_count: "Rows", feature_count: "Features", numeric_feature_count: "Numeric features",
  categorical_origin_feature_count: "Categorical features", class_imbalance_ratio: "Minority / majority ratio",
  possible_non_linear_structure: "Non-linear structure", high_dimensional: "High-dimensional", large_dataset: "Large dataset",
  strong_correlation_count: "Strong correlations", identifier_candidate_count: "Identifier columns",
};

function ModelCard({ model }: { model: ModelRecommendation }) {
  const tone = model.decision === "recommended" ? "good" : model.available ? "default" : "bad";
  return (
    <article className={`cap-card ${model.decision === "recommended" ? "run" : "skip"}`}>
      <div className="cap-head"><h4>{model.rank ? `#${model.rank} ` : ""}{model.label}</h4><Badge tone={tone}>{model.available ? titleCase(model.decision) : "Unavailable"}</Badge></div>
      <div className="cap-bar"><span style={{ width: `${model.score * 100}%`, background: model.decision === "recommended" ? palette.teal : palette.slate }} /></div>
      <p><b>{pct(model.score, 0)}</b> suitability · {titleCase(model.estimated_complexity)} complexity</p>
      <ul className="cap-reasons">{model.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
    </article>
  );
}

export default function ModelSelection() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState<AMRAResult | null>(null);
  const [job, setJob] = useState<TrainingJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!datasetId) return;
    void getRecommendations(datasetId).catch(() => recommendModels(datasetId)).then(setRecommendations).catch(() => setError("Recommendations are unavailable. Complete execution first."));
    void getTrainingJob(datasetId).then(setJob).catch(() => undefined);
  }, [datasetId]);

  useEffect(() => {
    if (!datasetId || !job || !["queued", "running"].includes(job.status)) return;
    const timer = window.setInterval(() => {
      void getTrainingJob(datasetId).then((next) => {
        setJob(next);
        if (next.status === "completed") navigate(`/datasets/${datasetId}/evaluation`);
      }).catch(() => setError("Unable to read model-training progress."));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [datasetId, job?.status, navigate]);

  async function train() {
    if (!datasetId) return;
    setError(null);
    try { setJob(await startTrainingJob(datasetId)); }
    catch { setError("Training could not be started. Check the workflow prerequisites and try again."); }
  }

  if (error && !recommendations) return <main className="page"><Callout tone="bad">{error}</Callout></main>;
  if (!recommendations) return <main className="page route-loading">Generating adaptive model recommendations…</main>;
  const recommended = recommendations.models.filter((model) => model.decision === "recommended");
  const other = recommendations.models.filter((model) => model.decision !== "recommended");
  const training = job?.status === "queued" || job?.status === "running";
  const progress = job && job.total_models ? Math.round(job.completed_models / job.total_models * 100) : 0;
  const chart = [...recommendations.models].sort((a, b) => b.score - a.score).map((model) => ({ name: model.label, score: model.score, recommended: model.decision === "recommended" }));
  const signals = Object.entries(recommendations.signals).filter(([key]) => key in SIGNAL_LABELS);

  return (
    <main className="page models-page">
      <PageHeader stage="Stage 06 · AMRA" title="Adaptive Model Recommendation"
        subtitle="Every candidate model is scored for suitability from the dataset's signals before any training happens."
        aside={<Badge tone="info">{titleCase(recommendations.problem_type)}</Badge>} />
      <StageGuide guide={guides.models} />

      <KpiRow>
        <Kpi label="Candidates scored" value={recommendations.summary.models_evaluated} hint="compatible with the problem type" />
        <Kpi label="Recommended" value={recommendations.summary.models_recommended} hint={`top ${recommendations.summary.top_k} will be trained`} tone="good" />
        <Kpi label="Incompatible" value={recommendations.incompatible_models.length} hint="wrong problem type, excluded" />
        <Kpi label="Top suitability" value={pct(chart[0]?.score, 0)} hint={chart[0]?.name} tone="info" />
      </KpiRow>

      <Section kicker="Ranking" title="Suitability scores" description="Scores are estimates from data characteristics. Real performance is measured in Evaluation.">
        <ChartGrid>
          <ChartCard title="AMRA suitability by model" subtitle="Teal = recommended for training" height={300}
            insight={`${chart[0]?.name} fits this data best. Training only the top models saves time without losing the best candidate.`}>
            <ResponsiveContainer>
              <BarChart data={chart} layout="vertical" margin={{ top: 4, right: 24, left: 12, bottom: 0 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                <YAxis type="category" dataKey="name" {...axisProps} width={190} interval={0} />
                <Tooltip {...tooltipProps} formatter={(v: number) => pct(v, 0)} />
                <Bar isAnimationActive={false} dataKey="score" radius={[0, 6, 6, 0]} barSize={22}>
                  {chart.map((d) => <Cell key={d.name} fill={d.recommended ? palette.teal : palette.slate} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <article className="ui-chart">
            <header><h3>Dataset signals AMRA used</h3><p>The evidence behind the scores</p></header>
            <div className="signal-list">
              {signals.map(([key, value]) => <div key={key}><span>{SIGNAL_LABELS[key]}</span><b>{typeof value === "boolean" ? (value ? "Yes" : "No") : typeof value === "number" && !Number.isInteger(value) ? value.toFixed(2) : String(value)}</b></div>)}
            </div>
          </article>
        </ChartGrid>
      </Section>

      <Section kicker="Selected" title="Recommended models" description="These will be trained with leakage-safe pipelines and compared on the same test set.">
        <div className="cap-grid">{recommended.map((model) => <ModelCard key={model.model_id} model={model} />)}</div>
      </Section>

      {training && job && <section className="training-progress" aria-live="polite"><div><strong>{job.message}</strong><span>{job.completed_models} of {job.total_models} models complete</span></div><div className="capability-bar"><span style={{ width: `${progress}%` }} /></div></section>}
      {job?.status === "failed" && <Callout tone="bad">{job.error ?? job.message}</Callout>}
      {error && <Callout tone="bad">{error}</Callout>}
      <div className="ui-actions">
        <button type="button" onClick={train} disabled={training}>{training ? "Training in progress…" : "Train recommended models →"}</button>
      </div>

      {other.length > 0 && (
        <Section kicker="Not selected" title="Other candidates" description="Scored but not trained, either because of a lower suitability score or because the package is unavailable.">
          <div className="cap-grid">{other.map((model) => <ModelCard key={model.model_id} model={model} />)}</div>
        </Section>
      )}
    </main>
  );
}
