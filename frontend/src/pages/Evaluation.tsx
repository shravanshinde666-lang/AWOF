import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis,
  Radar, RadarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { generateExplainability } from "../services/explainabilityService";
import { getEvaluation, tuneBestModel } from "../services/modelService";
import type { ModelEvaluationResult, ModelTrainingResult } from "../types/model";
import {
  Badge, Callout, ChartCard, ChartGrid, Kpi, KpiRow, PageHeader, Section, StageGuide,
  axisProps, gridProps, num, palette, pct, series, titleCase, tooltipProps,
} from "../components/ui/kit";
import { guides } from "../components/ui/guides";

type Curve = { x: number[]; y: number[] };
const m = (result: ModelTrainingResult, key: string) => {
  const value = result.test_metrics[key];
  return typeof value === "number" ? value : null;
};
const cv = (result: ModelTrainingResult, key: string) => {
  const value = (result.cross_validation_metrics as Record<string, unknown>)[key];
  return value;
};

const CLASSIFICATION_METRICS: Array<[string, string, string]> = [
  ["positive_recall", "Recall (churn)", "Share of real positives the model catches"],
  ["positive_precision", "Precision (churn)", "Share of positive alerts that are correct"],
  ["positive_f1", "F1 (churn)", "Balance of precision and recall"],
  ["roc_auc", "ROC-AUC", "Ranking quality: 0.5 = random, 1.0 = perfect"],
  ["accuracy", "Accuracy", "Share of all predictions that are correct"],
  ["macro_f1", "Macro F1", "F1 averaged equally over both classes"],
  ["brier_score", "Brier score ↓", "Probability error, lower is better"],
  ["log_loss", "Log loss ↓", "Penalty for confident mistakes, lower is better"],
];
const REGRESSION_METRICS: Array<[string, string, string]> = [
  ["r2", "R²", "Share of variance explained (1.0 = perfect)"],
  ["rmse", "RMSE ↓", "Typical prediction error in target units"],
  ["mae", "MAE ↓", "Average absolute error"],
];
const CLUSTERING_METRICS: Array<[string, string, string]> = [
  ["silhouette_score", "Silhouette", "Cluster separation (-1 to 1, higher is better)"],
  ["davies_bouldin_score", "Davies-Bouldin ↓", "Cluster overlap, lower is better"],
  ["calinski_harabasz_score", "Calinski-Harabasz", "Between- vs within-cluster dispersion"],
];
const LOWER_IS_BETTER = new Set(["brier_score", "log_loss", "rmse", "mae", "davies_bouldin_score"]);

function ConfusionMatrix({ result }: { result: ModelTrainingResult }) {
  const matrix = result.test_metrics.confusion_matrix as number[][] | undefined;
  if (!Array.isArray(matrix) || matrix.length !== 2) return <p className="ui-muted">Confusion matrix not available.</p>;
  const positive = String(result.test_metrics.positive_class ?? "Positive");
  const negative = ({ yes: "No", true: "False", "1": "0" } as Record<string, string>)[positive.toLowerCase()] ?? `Not ${positive}`;
  const [[tn, fp], [fn, tp]] = matrix;
  const total = tn + fp + fn + tp;
  const max = Math.max(tn, fp, fn, tp);
  const cell = (value: number, label: string, help: string, good: boolean) => (
    <div className={good ? "cm-cell good" : "cm-cell bad"} style={{ ["--alpha" as string]: String(0.15 + 0.75 * (value / max)) }}>
      <b>{value.toLocaleString()}</b><span>{label} · {(value / total * 100).toFixed(1)}%</span><small>{help}</small>
    </div>
  );
  return (
    <div className="cm">
      <div className="cm-corner" />
      <div className="cm-head">Predicted {negative}</div><div className="cm-head">Predicted {positive}</div>
      <div className="cm-side">Actual {negative}</div>
      {cell(tn, "True negative", "Correctly left alone", true)}
      {cell(fp, "False positive", "False alarm", false)}
      <div className="cm-side">Actual {positive}</div>
      {cell(fn, "False negative", "Missed — costly", false)}
      {cell(tp, "True positive", "Caught correctly", true)}
    </div>
  );
}

export default function Evaluation() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const [evaluation, setEvaluation] = useState<ModelEvaluationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [cmModel, setCmModel] = useState<string | null>(null);

  useEffect(() => {
    if (datasetId) void getEvaluation(datasetId).then(setEvaluation).catch(() => setError("No model evaluation is available yet. Train models from the Models stage first."));
  }, [datasetId]);

  const completed = useMemo(() => (evaluation?.results ?? []).filter((r) => r.status === "completed"), [evaluation]);
  const problem = evaluation?.problem_type ?? "classification";
  const metricDefs = problem === "classification" ? CLASSIFICATION_METRICS : problem === "regression" ? REGRESSION_METRICS : CLUSTERING_METRICS;
  const bestId = evaluation?.best_model?.model_id;
  const best = completed.find((r) => r.model_id === bestId) ?? completed[0];
  const cmResult = completed.find((r) => r.model_id === (cmModel ?? bestId)) ?? best;

  async function explain() { if (!datasetId) return; setExplaining(true); setError(null); try { await generateExplainability(datasetId); navigate(`/datasets/${datasetId}/explainability`); } catch { setError("The best model could not be explained."); } finally { setExplaining(false); } }
  async function tune() { if (!datasetId) return; setTuning(true); setError(null); try { await tuneBestModel(datasetId); setEvaluation(await getEvaluation(datasetId)); } catch { setError("Model tuning could not be completed."); } finally { setTuning(false); } }

  if (error && !evaluation) return <main className="page"><PageHeader stage="Stage 07 · Evaluation" title="Model Evaluation" /><Callout tone="warn">{error}</Callout></main>;
  if (!evaluation || !best) return <main className="page route-loading">Loading model evaluation…</main>;

  /* ---------- chart data ---------- */
  const barMetrics = metricDefs.filter(([key]) => !LOWER_IS_BETTER.has(key) && key !== "calinski_harabasz_score").slice(0, 5);
  const comparisonData = barMetrics.map(([key, label]) => ({ metric: label, ...Object.fromEntries(completed.map((r) => [titleCase(r.model_id), m(r, key) ?? 0])) }));
  const radarData = barMetrics.map(([key, label]) => ({ metric: label.replace(" (churn)", ""), ...Object.fromEntries(completed.map((r) => [titleCase(r.model_id), Math.max(0, m(r, key) ?? 0)])) }));
  const rocModels = completed.filter((r) => (r.test_metrics.roc_curve as Curve | undefined)?.x?.length);
  const curveData = (key: "roc_curve" | "pr_curve") => rocModels.map((r) => {
    const c = r.test_metrics[key] as Curve | undefined;
    return { name: titleCase(r.model_id), points: (c?.x ?? []).map((x, i) => ({ x, y: c!.y[i] })) };
  });
  const foldKey = completed.some((r) => Array.isArray(cv(r, "positive_f1_scores"))) ? "positive_f1_scores" : "scores";
  const folds = Math.max(0, ...completed.map((r) => ((cv(r, foldKey) as number[] | undefined) ?? []).length));
  const foldData = Array.from({ length: folds }, (_, i) => ({ fold: `Fold ${i + 1}`, ...Object.fromEntries(completed.map((r) => [titleCase(r.model_id), ((cv(r, foldKey) as number[] | undefined) ?? [])[i]])) }));
  const timeData = completed.map((r) => ({ model: titleCase(r.model_id), seconds: r.training_duration_ms / 1000, best: r.model_id === bestId }));

  const matrix = best.test_metrics.confusion_matrix as number[][] | undefined;
  const total = Array.isArray(matrix) ? matrix.flat().reduce((a, b) => a + b, 0) : 0;
  const majorityAccuracy = Array.isArray(matrix) && matrix.length === 2 ? Math.max(matrix[0][0] + matrix[0][1], matrix[1][0] + matrix[1][1]) / total : null;
  const caught = Array.isArray(matrix) && matrix.length === 2 ? matrix[1][1] : null;
  const positives = Array.isArray(matrix) && matrix.length === 2 ? matrix[1][0] + matrix[1][1] : null;
  const bestCv = (cv(best, "positive_f1_mean") ?? cv(best, "mean")) as number | null | undefined;

  const bestByMetric = (key: string) => {
    const values = completed.map((r) => m(r, key)).filter((v): v is number => v !== null);
    if (!values.length) return null;
    return LOWER_IS_BETTER.has(key) ? Math.min(...values) : Math.max(...values);
  };

  return (
    <main className="page evaluation-page">
      <PageHeader stage="Stage 07 · Evaluation" title="Model Evaluation"
        subtitle={`${completed.length} models trained on ${best.train_rows.toLocaleString()} rows, tested on ${best.test_rows.toLocaleString()} unseen rows.`}
        aside={<Badge tone="good">Best: {titleCase(best.model_id)}</Badge>} />
      <StageGuide guide={guides.evaluation} />

      <section className="ui-hero-card">
        <div>
          <p className="ui-kicker">Selected model</p>
          <h2>{titleCase(best.model_id)}</h2>
          <p>{evaluation.best_model?.why_selected}</p>
          {problem === "classification" && caught !== null && positives !== null && (
            <p className="ui-hero-line">It catches <b>{caught.toLocaleString()} of {positives.toLocaleString()}</b> real {String(best.test_metrics.positive_class ?? "positive")} cases in the test set ({pct(caught / positives, 0)}).</p>
          )}
        </div>
        <KpiRow>
          {problem === "classification" ? <>
            <Kpi label="Recall" value={pct(m(best, "positive_recall"))} hint="churners caught" tone="good" />
            <Kpi label="Precision" value={pct(m(best, "positive_precision"))} hint="alerts that are right" tone="info" />
            <Kpi label="ROC-AUC" value={num(m(best, "roc_auc"), 3)} hint="ranking quality" tone="info" />
            <Kpi label="Accuracy" value={pct(m(best, "accuracy"))} hint={majorityAccuracy !== null ? `baseline ${pct(majorityAccuracy)}` : undefined} />
            <Kpi label="CV F1" value={num(bestCv, 3)} hint="used for selection" tone="warn" />
          </> : metricDefs.map(([key, label]) => <Kpi key={key} label={label} value={num(m(best, key), 3)} />)}
        </KpiRow>
      </section>

      {problem === "classification" && majorityAccuracy !== null && (
        <Callout tone="info" title="Why not just use accuracy?">
          A model that always predicts the majority class would already score {pct(majorityAccuracy)} accuracy while catching <b>zero</b> churners.
          That is why AWOF ranks models on recall, F1 and ROC-AUC, and selects using cross-validation instead of the test set.
        </Callout>
      )}

      <Section kicker="Comparison" title="How the models compare" description="All values are measured on the same held-out test set.">
        <ChartGrid>
          <ChartCard title="Metric comparison" subtitle="Higher is better" insight={`${titleCase(best.model_id)} was selected on cross-validated F1, not on these test bars.`}>
            <ResponsiveContainer>
              <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid {...gridProps} vertical={false} />
                <XAxis dataKey="metric" {...axisProps} interval={0} fontSize={11} />
                <YAxis {...axisProps} domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                <Tooltip {...tooltipProps} formatter={(v: number) => pct(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {completed.map((r, i) => <Bar isAnimationActive={false} key={r.model_id} dataKey={titleCase(r.model_id)} fill={series[i % series.length]} radius={[4, 4, 0, 0]} />)}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Model profile (radar)" subtitle="Larger area = stronger all-round model">
            <ResponsiveContainer>
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke={palette.grid} />
                <PolarAngleAxis dataKey="metric" tick={{ fill: palette.axis, fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 1]} tick={false} axisLine={false} />
                {completed.map((r, i) => <Radar isAnimationActive={false} key={r.model_id} dataKey={titleCase(r.model_id)} stroke={series[i % series.length]} fill={series[i % series.length]} fillOpacity={r.model_id === bestId ? 0.3 : 0.08} strokeWidth={r.model_id === bestId ? 2.5 : 1.5} />)}
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip {...tooltipProps} formatter={(v: number) => pct(v)} />
              </RadarChart>
            </ResponsiveContainer>
          </ChartCard>
        </ChartGrid>
      </Section>

      {problem === "classification" && cmResult && (
        <Section kicker="Errors" title="Confusion matrix" description="Where the model is right and where it makes mistakes on the test set."
          aside={<div className="ui-segmented">{completed.map((r) => <button type="button" key={r.model_id} className={r.model_id === cmResult.model_id ? "active" : ""} onClick={() => setCmModel(r.model_id)}>{titleCase(r.model_id)}</button>)}</div>}>
          <div className="ui-two-col">
            <ConfusionMatrix result={cmResult} />
            <div className="ui-explain-list">
              <h4>Reading the matrix</h4>
              <p><b className="t-good">True positives</b>: churners correctly flagged, so the retention team can act.</p>
              <p><b className="t-bad">False negatives</b>: churners the model missed. In churn this is the <b>most expensive</b> error, which is why recall matters.</p>
              <p><b className="t-bad">False positives</b>: loyal customers flagged by mistake. They cost a discount or a call, which is much cheaper than losing a customer.</p>
              <p><b className="t-good">True negatives</b>: loyal customers correctly left alone.</p>
            </div>
          </div>
        </Section>
      )}

      {rocModels.length > 0 && (
        <Section kicker="Threshold-free view" title="ROC and precision–recall curves" description="These curves show performance at every possible decision threshold, not just 0.5.">
          <ChartGrid>
            <ChartCard title="ROC curve" subtitle="True-positive rate vs false-positive rate" insight="The further a curve bows towards the top-left, the better. The dashed diagonal is random guessing (AUC 0.5).">
              <ResponsiveContainer>
                <LineChart margin={{ top: 8, right: 12, left: -12, bottom: 12 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis type="number" dataKey="x" domain={[0, 1]} {...axisProps} label={{ value: "False-positive rate", position: "insideBottom", offset: -6, fill: palette.axis, fontSize: 12 }} />
                  <YAxis type="number" dataKey="y" domain={[0, 1]} {...axisProps} />
                  <Tooltip {...tooltipProps} formatter={(v: number) => num(v, 2)} />
                  <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke={palette.slate} strokeDasharray="5 5" />
                  {curveData("roc_curve").map((c, i) => <Line isAnimationActive={false} key={c.name} data={c.points} dataKey="y" name={c.name} stroke={series[i % series.length]} dot={false} strokeWidth={2} type="monotone" />)}
                  <Legend wrapperStyle={{ fontSize: 12 }} verticalAlign="top" />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Precision–recall curve" subtitle="Precision vs recall" insight="Catching more churners (higher recall) costs precision. The business chooses where to sit on this curve.">
              <ResponsiveContainer>
                <LineChart margin={{ top: 8, right: 12, left: -12, bottom: 12 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis type="number" dataKey="x" domain={[0, 1]} {...axisProps} label={{ value: "Recall", position: "insideBottom", offset: -6, fill: palette.axis, fontSize: 12 }} />
                  <YAxis type="number" dataKey="y" domain={[0, 1]} {...axisProps} />
                  <Tooltip {...tooltipProps} formatter={(v: number) => num(v, 2)} />
                  {curveData("pr_curve").map((c, i) => <Line isAnimationActive={false} key={c.name} data={c.points} dataKey="y" name={c.name} stroke={series[i % series.length]} dot={false} strokeWidth={2} type="monotone" />)}
                  <Legend wrapperStyle={{ fontSize: 12 }} verticalAlign="top" />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </ChartGrid>
        </Section>
      )}

      <Section kicker="Reliability" title="Stability and cost" description="A good model scores consistently across cross-validation folds and trains in reasonable time.">
        <ChartGrid>
          {foldData.length > 0 && (
            <ChartCard title={`Cross-validation scores per fold (${foldKey === "positive_f1_scores" ? "churn-class F1" : String(cv(best, "metric") ?? "score")})`} subtitle="5-fold stratified CV on the training data" insight="Flat lines mean the model is stable. Large swings between folds are a sign of over-fitting.">
              <ResponsiveContainer>
                <LineChart data={foldData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="fold" {...axisProps} />
                  <YAxis {...axisProps} domain={["auto", "auto"]} tickFormatter={(v) => num(v, 2)} />
                  <Tooltip {...tooltipProps} formatter={(v: number) => num(v, 3)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {completed.map((r, i) => <Line isAnimationActive={false} key={r.model_id} dataKey={titleCase(r.model_id)} stroke={series[i % series.length]} strokeWidth={2} dot={{ r: 4 }} />)}
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          )}
          <ChartCard title="Training time" subtitle="Seconds, including cross-validation">
            <ResponsiveContainer>
              <BarChart data={timeData} layout="vertical" margin={{ top: 8, right: 24, left: 24, bottom: 0 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" {...axisProps} tickFormatter={(v) => `${v}s`} />
                <YAxis type="category" dataKey="model" {...axisProps} width={150} />
                <Tooltip {...tooltipProps} formatter={(v: number) => `${v.toFixed(2)} s`} />
                <Bar isAnimationActive={false} dataKey="seconds" radius={[0, 6, 6, 0]}>{timeData.map((d) => <Cell key={d.model} fill={d.best ? palette.teal : palette.primary} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </ChartGrid>
      </Section>

      <Section kicker="Details" title="Full metric table" description="Best value in each row is highlighted.">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead><tr><th>Metric</th><th>Meaning</th>{completed.map((r) => <th key={r.model_id}>{titleCase(r.model_id)}{r.model_id === bestId && <Badge tone="good">best</Badge>}</th>)}</tr></thead>
            <tbody>
              {metricDefs.map(([key, label, meaning]) => {
                const top = bestByMetric(key);
                return <tr key={key}><th>{label}</th><td className="ui-muted">{meaning}</td>{completed.map((r) => { const v = m(r, key); return <td key={r.model_id} className={v !== null && v === top ? "ui-top" : ""}>{num(v, 3)}</td>; })}</tr>;
              })}
              <tr><th>CV score</th><td className="ui-muted">Mean across folds (selection metric)</td>{completed.map((r) => <td key={r.model_id}>{num((cv(r, "positive_f1_mean") ?? cv(r, "mean")) as number, 3)}</td>)}</tr>
              <tr><th>AMRA score</th><td className="ui-muted">Pre-training suitability</td>{completed.map((r) => <td key={r.model_id}>{pct(r.amra_score, 0)}</td>)}</tr>
              <tr><th>Preprocessing</th><td className="ui-muted">Fitted inside each training fold</td>{completed.map((r) => <td key={r.model_id} className="ui-small">{[r.preprocessing_plan?.numeric_imputation && `${r.preprocessing_plan.numeric_imputation} imputation`, r.preprocessing_plan?.categorical_encoding?.replace("_", "-"), r.preprocessing_plan?.scaling && `${r.preprocessing_plan.scaling} scaling`].filter(Boolean).join(" · ")}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Section>

      {error && <Callout tone="bad">{error}</Callout>}
      <div className="ui-actions">
        <button type="button" onClick={explain} disabled={explaining}>{explaining ? "Generating explanation…" : "Explain best model →"}</button>
        <button type="button" className="ui-secondary" onClick={tune} disabled={tuning}>{tuning ? "Tuning…" : "Tune best model"}</button>
        <Link className="ui-link" to={`/datasets/${datasetId}/research`}>Research comparison</Link>
      </div>
    </main>
  );
}
