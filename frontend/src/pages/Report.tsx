import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getFinalReport, type FinalReportResponse } from "../services/datasetService";
import { getProfile, getVisualInsights, type VisualInsights } from "../services/profileService";
import type { DatasetProfile, ProfileValue } from "../types/profile";
import { BrandMark, Icon } from "../components/ui/Icon";

const labels: Record<string, string> = { profile: "Dataset Profile", configuration: "Analysis Configuration", capabilities: "ACSA Decisions", workflow: "AWGA Workflow", pruned_workflow: "Optimized Workflow", execution: "Execution Summary", model_recommendations: "AMRA Recommendations", model_evaluation: "Model Evaluation", explainability: "Explainability", business_priority: "CIPS Priorities" };
const number = (item: number | null | undefined, digits = 0) => item == null || !Number.isFinite(item) ? "—" : new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(item);
const value = (item: ProfileValue | undefined) => item == null ? "—" : String(item);
const title = (item: string) => item.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyStage = Record<string, any>;
type Fact = [string, string];

const pctText = (item: unknown, digits = 1) => typeof item === "number" && Number.isFinite(item) ? `${(item * 100).toFixed(digits)}%` : "—";
const text = (item: unknown) => item == null || item === "" ? "—" : typeof item === "string" ? title(item) : String(item);

/* Curated, analyst-relevant metrics per stage. Identifiers, versions and timestamps are left out on purpose. */
function stageFacts(name: string, s: AnyStage): Fact[] {
  switch (name) {
    case "profile": return [
      ["Rows", number(s.summary?.rows)], ["Columns", number(s.summary?.columns)],
      ["Missing cells", number(s.summary?.missing_cells)], ["Duplicate rows", number(s.summary?.duplicate_rows)],
    ];
    case "configuration": return [
      ["Objective", s.business_objective?.label ?? "—"], ["Target", s.target?.column ?? "Not required"],
      ["Problem type", text(s.problem_type)], ["Status", s.valid ? "Valid" : "Needs review"],
    ];
    case "capabilities": return [
      ["Run", number(s.summary?.run_count)], ["Optional", number(s.summary?.optional_count)],
      ["Skipped", number(s.summary?.skip_count)], ["Scored", number(s.summary?.total_capabilities)],
    ];
    case "workflow": return [
      ["Nodes", number(s.summary?.total_nodes)], ["Adaptive nodes", number(s.summary?.adaptive_nodes)],
      ["Excluded", number(s.summary?.excluded_capabilities)], ["Valid DAG", s.validation?.is_dag ? "Yes" : "No"],
    ];
    case "pruned_workflow": return [
      ["Active nodes", number(s.summary?.total_nodes)], ["Pruned", number(s.summary?.pruned_nodes)],
      ["Valid DAG", s.validation?.is_dag ? "Yes" : "No"],
    ];
    case "execution": return [
      ["Executed", number(s.summary?.executed_nodes)], ["Deferred", number(s.summary?.deferred_nodes)],
      ["Failed", number(s.summary?.failed_nodes)], ["Duration", `${number(s.summary?.total_duration_ms, 2)} ms`],
    ];
    case "model_recommendations": {
      const top = [...(s.models ?? [])].filter((m: AnyStage) => m.rank).sort((a: AnyStage, b: AnyStage) => a.rank - b.rank)[0];
      return [
        ["Evaluated", number(s.summary?.models_evaluated)], ["Recommended", number(s.summary?.models_recommended)],
        ["Top ranked", top?.label ?? "—"],
      ];
    }
    case "model_evaluation": {
      const bestId = s.best_model?.model_id;
      const best: AnyStage | undefined = (s.results ?? []).find((r: AnyStage) => r.model_id === bestId);
      const m = best?.test_metrics ?? {};
      const metrics: Fact[] = s.problem_type === "classification"
        ? [["Recall", pctText(m.positive_recall)], ["ROC-AUC", number(m.roc_auc, 3)]]
        : s.problem_type === "regression"
          ? [["R²", number(m.r2, 3)], ["RMSE", number(m.rmse, 3)]]
          : [["Silhouette", number(m.silhouette_score, 3)]];
      return [["Best model", text(bestId)], ...metrics, ["Models trained", number((s.results ?? []).length)]];
    }
    case "explainability": return [
      ["Model", text(s.model_id)], ["Method", text(s.explanation_method)],
      ["Top feature", s.global_importance?.[0]?.feature ?? "—"],
    ];
    case "business_priority": return [
      ["Scored", number(s.summary?.entities_scored)], ["Immediate", number(s.summary?.immediate_count)],
      ["High", number(s.summary?.high_count)], ["Monitor", number(s.summary?.monitor_count)],
    ];
    default: return [];
  }
}

function StageSummary({ name, stage, index }: { name: string; stage: unknown; index: number }) {
  const step = String(index + 1).padStart(2, "0");
  if (!stage || typeof stage !== "object") {
    return <article className="report-stage report-stage-empty">
      <header><span className="report-stage-index">{step}</span><h3>{labels[name] ?? title(name)}</h3></header>
      <p>Not completed</p>
    </article>;
  }
  const facts = stageFacts(name, stage as AnyStage);
  return <article className="report-stage">
    <header><span className="report-stage-index">{step}</span><h3>{labels[name] ?? title(name)}</h3><Icon name="check" size={15} /></header>
    {facts.length > 0 && <dl>{facts.map(([key, item]) => <div key={key}><dt>{key}</dt><dd title={item}>{item}</dd></div>)}</dl>}
  </article>;
}

function ProfileVisuals({ profile, insights }: { profile: DatasetProfile; insights: VisualInsights | null }) {
  const types = [["Numerical", profile.summary.numerical_columns, "navy"], ["Categorical", profile.summary.categorical_columns, "cyan"], ["Boolean", profile.summary.boolean_columns, "amber"], ["Date / text", profile.summary.datetime_columns + profile.summary.text_columns, "slate"]] as const;
  const total = Math.max(profile.summary.columns, 1);
  const missing = Object.entries(profile.quality.missing_values.by_column).filter(([, info]) => info.missing_count > 0).sort((a, b) => b[1].missing_percentage - a[1].missing_percentage).slice(0, 8);
  const correlations = profile.correlations.pairs.filter((pair) => pair.correlation !== null).sort((a, b) => Math.abs(b.correlation ?? 0) - Math.abs(a.correlation ?? 0)).slice(0, 6);
  const histogram = profile.column_types.map((column) => profile.columns[column.column]).find((column) => column?.distribution?.histogram);
  const counts = histogram?.distribution?.histogram?.counts ?? [];
  const maxCount = Math.max(...counts, 1);
  return <>
    <section className="report-section report-executive"><div><p className="eyebrow">Executive summary</p><h2>Data readiness</h2></div><div className="report-score"><strong>{Math.max(0, 100 - profile.summary.missing_percentage - profile.summary.duplicate_percentage).toFixed(0)}</strong><span>/ 100</span></div></section>
    <section className="report-kpis"><article><span>Rows analysed</span><strong>{number(profile.summary.rows)}</strong></article><article><span>Columns profiled</span><strong>{number(profile.summary.columns)}</strong></article><article><span>Missing cells</span><strong>{number(profile.summary.missing_cells)}</strong><small>{number(profile.summary.missing_percentage, 2)}%</small></article><article><span>Duplicate rows</span><strong>{number(profile.summary.duplicate_rows)}</strong><small>{number(profile.summary.duplicate_percentage, 2)}%</small></article></section>
    <section className="report-chart-grid"><article className="report-section"><p className="eyebrow">Schema</p><h2>Attribute mix</h2><div className="report-type-bars">{types.map(([label, count, tone]) => <div key={label}><span>{label}</span><i><b className={tone} style={{ width: `${count / total * 100}%` }} /></i><strong>{count}</strong></div>)}</div></article><article className="report-section"><p className="eyebrow">Quality</p><h2>Missing by column</h2>{missing.length ? <div className="report-bars">{missing.map(([column, info]) => <div key={column}><span title={column}>{column}</span><i><b style={{ width: `${Math.max(2, info.missing_percentage)}%` }} /></i><strong>{number(info.missing_percentage, 1)}%</strong></div>)}</div> : <p className="report-empty">No missing values.</p>}</article></section>
    <section className="report-chart-grid"><article className="report-section"><p className="eyebrow">Relationships</p><h2>Strongest correlations</h2>{correlations.length ? <div className="report-bars correlation-report-bars">{correlations.map((pair) => <div key={`${pair.feature_1}-${pair.feature_2}`}><span>{pair.feature_1} × {pair.feature_2}</span><i><b className={(pair.correlation ?? 0) < 0 ? "negative" : ""} style={{ width: `${Math.abs(pair.correlation ?? 0) * 100}%` }} /></i><strong>{number(pair.correlation, 2)}</strong></div>)}</div> : <p className="report-empty">No correlation pairs.</p>}</article><article className="report-section"><p className="eyebrow">Distribution</p><h2>{histogram?.column ?? "Numerical distribution"}</h2>{counts.length ? <div className="report-histogram" role="img" aria-label={`Histogram for ${histogram?.column}`}>{counts.map((count, index) => <i key={index} style={{ height: `${Math.max(3, count / maxCount * 100)}%` }} title={`${count} values`} />)}</div> : <p className="report-empty">No numerical columns.</p>}</article></section>
    {insights?.target_distribution.length ? <section className="report-section"><p className="eyebrow">Target</p><h2>{insights.target} distribution</h2><div className="report-bars">{insights.target_distribution.map((item) => <div key={item.label}><span>{item.label}</span><i><b style={{ width: `${item.percentage}%` }} /></i><strong>{number(item.percentage, 1)}%</strong></div>)}</div></section> : null}
  </>;
}

export default function Report() {
  const { datasetId } = useParams<{ datasetId: string }>(); const [data, setData] = useState<FinalReportResponse | null>(null); const [profile, setProfile] = useState<DatasetProfile | null>(null); const [insights, setInsights] = useState<VisualInsights | null>(null);
  useEffect(() => { if (datasetId) void Promise.all([getFinalReport(datasetId), getProfile(datasetId).catch(() => null), getVisualInsights(datasetId).catch(() => null)]).then(([report, loadedProfile, loadedInsights]) => { setData(report); setProfile(loadedProfile); setInsights(loadedInsights); }); }, [datasetId]);
  const completedStages = useMemo(() => data ? Object.entries(data.stages).filter(([, stage]) => Boolean(stage)) : [], [data]);
  if (!data) return <main className="page route-loading"><span className="spinner" />Loading</main>;
  return <main className="page report-page"><div className="report-actions"><Link className="back-link" to={`/datasets/${datasetId}/research`}><Icon name="arrowLeft" size={16} />Research</Link><button type="button" onClick={() => window.print()}><Icon name="print" size={16} />Export PDF</button></div><header className="report-cover"><div className="report-cover-brand"><BrandMark size={36} reverse /><p>AWOF · ADAPTIVE WORKFLOW OPTIMIZATION FRAMEWORK</p></div><h1>Analysis report</h1><h2>{data.dataset.original_filename}</h2><div><span>{data.dataset.rows.toLocaleString()} rows</span><span>{data.dataset.columns.toLocaleString()} columns</span><span>{completedStages.length} stages complete</span></div></header>{profile ? <ProfileVisuals profile={profile} insights={insights} /> : <section className="report-section"><h2>Profile unavailable</h2></section>}<section className="report-section report-stage-section"><div><p className="eyebrow">Analysis trace</p><h2>Stage results</h2></div><div className="report-stage-grid">{Object.entries(data.stages).map(([name, stage], index) => <StageSummary key={name} name={name} stage={stage} index={index} />)}</div></section><section className="report-section"><p className="eyebrow">Limitations</p><h2>Notes</h2><ul className="report-limitations">{data.limitations.map((item) => <li key={item}>{item}</li>)}</ul></section></main>;
}
