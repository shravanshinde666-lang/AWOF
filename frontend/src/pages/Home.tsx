import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  getDatasetSummary,
  getFinalReport,
  listDatasets,
  type DatasetSummaryResponse,
  type FinalReportResponse,
} from "../services/datasetService";
import { Icon } from "../components/ui/Icon";

type AnyMap = Record<string, any>;

const workflowStages = [
  ["Intelligence", "profile"], ["Configure", "configuration"],
  ["ACSA", "capabilities"], ["Workflow", "workflow"],
  ["Execute", "execution"], ["AMRA", "model_recommendations"],
  ["Evaluation", "model_evaluation"], ["Explain", "explainability"],
  ["Priorities", "business_priority"],
] as const;

export default function Home() {
  const [projects, setProjects] = useState<DatasetSummaryResponse[]>([]);
  const [report, setReport] = useState<FinalReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadOverview() {
      try {
        const datasets = await listDatasets();
        const summaries = await Promise.allSettled(
          datasets.slice(0, 6).map(item => getDatasetSummary(item.dataset_id)),
        );
        const available = summaries
          .filter((item): item is PromiseFulfilledResult<DatasetSummaryResponse> => item.status === "fulfilled")
          .map(item => item.value);
        if (cancelled) return;
        setProjects(available);
        if (available[0]) {
          const compactReport = await getFinalReport(available[0].dataset.dataset_id, true);
          if (!cancelled) setReport(compactReport);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The project overview could not be loaded.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadOverview();
    return () => { cancelled = true; };
  }, []);

  const current = projects[0];
  const completedStages = useMemo(
    () => new Set(current?.stages.map(item => item.stage) ?? []),
    [current],
  );
  const data = (report?.stages ?? {}) as AnyMap;
  const profileSummary = data.profile?.summary;
  const config = data.configuration?.configuration ?? data.configuration;
  const acsa = data.capabilities;
  const evaluation = data.model_evaluation;
  const explainability = data.explainability;
  const cipsSummary = data.business_priority?.summary;
  const missingPercentage = typeof profileSummary?.missing_percentage === "number"
    ? `${profileSummary.missing_percentage.toFixed(3)}%`
    : null;

  if (loading) return <main className="home-page route-loading" role="status"><span className="spinner" />Loading</main>;

  return <main className="home-page overview-page">
    <header className="overview-header"><div><p className="eyebrow">Workspace</p><h1>Overview</h1></div></header>
    {error && <p className="error-message" role="alert"><Icon name="alert" size={16} />{error}</p>}
    {current ? <>
      <section className="stage-kpis">
        <article><span>Rows</span><strong>{current.dataset.rows.toLocaleString()}</strong></article>
        <article><span>Columns</span><strong>{current.dataset.columns}</strong></article>
        <article><span>Target</span><strong>{config?.target?.column ?? "—"}</strong></article>
        <article><span>Problem type</span><strong style={{ textTransform: "capitalize" }}>{config?.problem_type?.replaceAll("_", " ") ?? "—"}</strong></article>
        <article><span>Missing cells</span><strong>{profileSummary ? (profileSummary.missing_cells ?? 0).toLocaleString() : "—"}</strong>{missingPercentage && <small>{missingPercentage}</small>}</article>
        <article><span>Duplicate rows</span><strong>{profileSummary?.duplicate_rows ?? "—"}</strong></article>
      </section>
      <section className="dashboard-card">
        <div className="section-heading"><div><p className="eyebrow">Current analysis</p><h2>{current.dataset.original_filename}</h2></div><div className="overview-links"><Link className="ui-link" to={`/datasets/${current.dataset.dataset_id}/history`}><Icon name="history" size={16} />History</Link><Link className="primary-link" to={`/datasets/${current.dataset.dataset_id}/intelligence`}>Open<Icon name="arrowRight" size={16} /></Link></div></div>
        <div className="overview-stage-grid">{workflowStages.map(([label, key]) => <article className={completedStages.has(key) ? "complete" : "pending"} key={key}><span>{completedStages.has(key) && <Icon name="check" size={14} />}</span><strong>{label}</strong><small>{completedStages.has(key) ? "Complete" : "Pending"}</small></article>)}</div>
      </section>
      <section className="dashboard-grid overview-insights">
        <article className="dashboard-card"><span className="card-kicker">Capabilities</span><h3>{acsa?.summary ? `${acsa.summary.run_count} run` : "—"}</h3>{acsa?.summary && <p>{acsa.summary.optional_count} optional · {acsa.summary.skip_count} skipped</p>}</article>
        <article className="dashboard-card"><span className="card-kicker">Best model</span><h3>{evaluation?.best_model?.model_id?.replaceAll("_", " ") ?? "—"}</h3></article>
        <article className="dashboard-card"><span className="card-kicker">Top feature</span><h3>{explainability?.global_importance?.[0]?.feature ?? "—"}</h3>{explainability?.explanation_method && <p style={{ textTransform: "capitalize" }}>{explainability.explanation_method.replaceAll("_", " ")}</p>}</article>
        <article className="dashboard-card"><span className="card-kicker">Priorities</span><h3>{cipsSummary ? `${cipsSummary.immediate_count} immediate` : "—"}</h3>{cipsSummary && <p>{cipsSummary.entities_scored.toLocaleString()} scored</p>}</article>
        <article className="dashboard-card"><span className="card-kicker">Research</span><h3>{report?.research ? "Available" : "—"}</h3></article>
      </section>
    </> : <section className="hero-panel"><span className="hero-mark"><Icon name="upload" size={24} /></span><h1>Start an analysis</h1><p className="subtitle">CSV, XLSX or XLS up to 50 MB</p><Link className="primary-link" to="/upload"><Icon name="plus" size={16} />New analysis</Link></section>}
    {projects.length > 0 && <section className="project-list"><h2>Recent projects</h2>{projects.map(project => <Link className="project-row" to={`/datasets/${project.dataset.dataset_id}/intelligence`} key={project.dataset.dataset_id}><span><i className="file-icon"><Icon name="file" size={18} /></i><span><strong>{project.dataset.original_filename}</strong><small>{project.dataset.rows.toLocaleString()} rows · {project.dataset.columns} columns</small></span></span><b>{project.stages.length} stages<Icon name="chevronRight" size={16} /></b></Link>)}</section>}
  </main>;
}
