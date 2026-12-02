import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

import {
  getDatasetExperiments,
  getExperiment,
  runComparison,
} from "../services/experimentService";
import type {
  ExperimentSummary,
  MeasuredValue,
  PipelineExperimentResult,
  ResearchExperimentResult,
} from "../types/experiment";
import { Callout, Kpi, PageHeader, Section } from "../components/ui/kit";
import { Icon } from "../components/ui/Icon";

const PERFORMANCE_KEYS = {
  classification: ["f1", "accuracy", "precision", "recall", "roc_auc"],
  regression: ["rmse", "mae", "r2"],
  clustering: ["silhouette_score", "davies_bouldin_score", "calinski_harabasz_score"],
} as const;

function measuredMean(value: MeasuredValue | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  return value && Number.isFinite(value.mean) ? value.mean : null;
}

function measuredDeviation(value: MeasuredValue | undefined): number | null {
  if (typeof value === "number") return null;
  return value && Number.isFinite(value.std) ? value.std : null;
}

function includeRunStatistic(
  value: MeasuredValue | undefined,
  statistic: { mean: number; std: number } | undefined,
): MeasuredValue | undefined {
  return statistic ?? value;
}

function formatNumber(value: number | null | undefined, digits = 3): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "N/A"
    : value.toFixed(digits);
}

function formatMeasured(value: MeasuredValue | undefined, unit: string): string {
  const mean = measuredMean(value);
  const deviation = measuredDeviation(value);
  if (mean === null) return "N/A";
  const formattedMean = `${formatNumber(mean, 2)} ${unit}`;
  return deviation === null ? formattedMean : `${formattedMean} +/- ${formatNumber(deviation, 2)} ${unit}`;
}

function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined ? "N/A" : `${formatNumber(value, 1)}%`;
}

function modelNames(pipeline: PipelineExperimentResult): string {
  return pipeline.models.trained_ids?.length
    ? pipeline.models.trained_ids.join(", ")
    : "No successfully trained models reported";
}

function bestModelName(pipeline: PipelineExperimentResult): string {
  const best = pipeline.best_model;
  return best ? (best.label ?? best.model_id) : "N/A";
}

function ComparisonBar({ label, baseline, awof, unit }: { label: string; baseline: MeasuredValue | undefined; awof: MeasuredValue | undefined; unit: string }) {
  const baselineValue = measuredMean(baseline);
  const awofValue = measuredMean(awof);
  const maximum = Math.max(baselineValue ?? 0, awofValue ?? 0, 1);
  const width = (value: number | null) => value === null ? "0%" : `${(value / maximum) * 100}%`;
  return (
    <section className="card">
      <h3>{label}</h3>
      <div className="importance-row"><span>Fixed</span><div className="importance-track"><span style={{ width: width(baselineValue) }} /></div><small>{formatMeasured(baseline, unit)}</small></div>
      <div className="importance-row"><span>AWOF</span><div className="importance-track"><span style={{ width: width(awofValue) }} /></div><small>{formatMeasured(awof, unit)}</small></div>
    </section>
  );
}

function CountComparisonBar({ label, baseline, awof }: { label: string; baseline: number; awof: number }) {
  const maximum = Math.max(baseline, awof, 1);
  return (
    <section className="card">
      <h3>{label}</h3>
      <div className="importance-row"><span>Fixed</span><div className="importance-track"><span style={{ width: `${(baseline / maximum) * 100}%` }} /></div><small>{baseline}</small></div>
      <div className="importance-row"><span>AWOF</span><div className="importance-track"><span style={{ width: `${(awof / maximum) * 100}%` }} /></div><small>{awof}</small></div>
    </section>
  );
}

function ResultView({ result }: { result: ResearchExperimentResult }) {
  const { baseline, awof, comparison } = result;
  const metricKeys = PERFORMANCE_KEYS[result.problem_type];
  const runtime = (p: PipelineExperimentResult) => includeRunStatistic(p.timings_ms.overall, p.run_statistics?.timings_ms?.overall);
  const memory = (p: PipelineExperimentResult) => includeRunStatistic(p.resources.peak_python_memory_mb, p.run_statistics?.resources?.peak_python_memory_mb);

  return (
    <>
      <div className="ui-kpi-row">
        <Kpi label="Modules avoided" value={comparison.module_reduction_count} hint={formatPercent(comparison.module_reduction_percentage)} tone="good" />
        <Kpi label="Models avoided" value={comparison.model_reduction_count} hint={formatPercent(comparison.model_reduction_percentage)} tone="good" />
        <Kpi label="Time difference" value={`${formatNumber(comparison.execution_time_difference_ms, 0)} ms`} hint={formatPercent(comparison.execution_time_reduction_percentage)} tone="info" />
        <Kpi label="Memory difference" value={`${formatNumber(comparison.memory_difference_mb, 1)} MB`} hint={formatPercent(comparison.memory_reduction_percentage)} tone="info" />
        <Kpi label={`${comparison.performance.metric} difference`} value={formatNumber(comparison.performance.difference)} hint={comparison.performance.direction} tone="warn" />
      </div>

      <Section kicker={`${result.dataset_name} · ${result.metadata.runs} runs`} title="Fixed pipeline vs AWOF">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead><tr><th>Measure</th><th>Fixed pipeline</th><th>AWOF</th></tr></thead>
            <tbody>
              <tr><th>Modules considered</th><td>{baseline.workflow_modules.considered}</td><td>{awof.workflow_modules.considered}</td></tr>
              <tr><th>Modules selected</th><td>{baseline.workflow_modules.selected ?? "—"}</td><td>{awof.workflow_modules.selected ?? "—"}</td></tr>
              <tr><th>Modules pruned</th><td>{baseline.workflow_modules.pruned ?? "—"}</td><td>{awof.workflow_modules.pruned ?? "—"}</td></tr>
              <tr><th>Modules executed</th><td>{baseline.workflow_modules.executed}</td><td>{awof.workflow_modules.executed}</td></tr>
              <tr><th>Models trained</th><td>{baseline.models.trained}</td><td>{awof.models.trained}</td></tr>
              <tr><th>Execution time</th><td>{formatMeasured(runtime(baseline), "ms")}</td><td>{formatMeasured(runtime(awof), "ms")}</td></tr>
              <tr><th>Peak Python memory</th><td>{formatMeasured(memory(baseline), "MB")}</td><td>{formatMeasured(memory(awof), "MB")}</td></tr>
              {metricKeys.map((metric) => (
                <tr key={metric}><th style={{ textTransform: "capitalize" }}>{metric.replaceAll("_", " ")}</th><td>{formatNumber(baseline.best_metrics[metric])}</td><td>{formatNumber(awof.best_metrics[metric])}</td></tr>
              ))}
              <tr><th>Best model</th><td>{bestModelName(baseline)}</td><td>{bestModelName(awof)}</td></tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section kicker="Measured" title="Resource comparison">
        <div className="compare-grid">
          <ComparisonBar label="Mean runtime" baseline={runtime(baseline)} awof={runtime(awof)} unit="ms" />
          <ComparisonBar label="Mean peak memory" baseline={memory(baseline)} awof={memory(awof)} unit="MB" />
          <CountComparisonBar label="Models trained" baseline={baseline.models.trained} awof={awof.models.trained} />
          <CountComparisonBar label="Modules executed" baseline={baseline.workflow_modules.executed} awof={awof.workflow_modules.executed} />
        </div>
      </Section>

      <div className="compare-models">
        <div><span>Fixed pipeline models</span><b>{modelNames(baseline)}</b></div>
        <div><span>AWOF models</span><b>{modelNames(awof)}</b></div>
      </div>

      {comparison.factual_statements.length > 0 && (
        <Section kicker="Findings" title="Observations">
          <ul className="fact-list">{comparison.factual_statements.map((statement) => <li key={statement}>{statement}</li>)}</ul>
        </Section>
      )}

      {result.warnings.map((warning) => <Callout tone="warn" key={warning}>{warning}</Callout>)}
    </>
  );
}

export default function ResearchComparison() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const [runs, setRuns] = useState("3");
  const [experimentName, setExperimentName] = useState("");
  const [history, setHistory] = useState<ExperimentSummary[]>([]);
  const [result, setResult] = useState<ResearchExperimentResult | null>(null);
  const [selectedExperimentId, setSelectedExperimentId] = useState("");
  const [running, setRunning] = useState(false);
  const [loadingResult, setLoadingResult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!datasetId) return;
    const id = datasetId;
    let active = true;

    async function loadHistory() {
      try {
        const experiments = await getDatasetExperiments(id);
        if (!active) return;
        setHistory(experiments);
        const latest = experiments[0];
        if (!latest) return;
        setSelectedExperimentId(latest.experiment_id);
        setLoadingResult(true);
        const latestResult = await getExperiment(latest.experiment_id);
        if (active) setResult(latestResult);
      } catch {
        if (active) setError("Saved experiments could not be loaded.");
      } finally {
        if (active) setLoadingResult(false);
      }
    }

    void loadHistory();
    return () => { active = false; };
  }, [datasetId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!datasetId) return;
    const runCount = Number(runs);
    if (!Number.isInteger(runCount) || runCount < 1 || runCount > 10) {
      setError("Benchmark runs must be a whole number from 1 to 10.");
      return;
    }

    setRunning(true);
    setError(null);
    try {
      const generated = await runComparison(datasetId, runCount, experimentName);
      setResult(generated);
      setSelectedExperimentId(generated.experiment_id);
      const refreshedHistory = await getDatasetExperiments(datasetId);
      setHistory(refreshedHistory);
    } catch {
      setError("The comparison could not be completed.");
    } finally {
      setRunning(false);
    }
  }

  async function selectExperiment(experimentId: string) {
    setSelectedExperimentId(experimentId);
    if (!experimentId) return;
    setLoadingResult(true);
    setError(null);
    try {
      setResult(await getExperiment(experimentId));
    } catch {
      setError("The selected research experiment could not be retrieved.");
    } finally {
      setLoadingResult(false);
    }
  }

  return (
    <main className="page">
      <PageHeader stage="Stage 10 · Research" title="Research comparison"
        aside={<Link className="ui-link" to={`/datasets/${datasetId}/report`}><Icon name="report" size={16} />Final report</Link>} />

      <section className="card">
        <form className="research-form" onSubmit={submit}>
          <label className="select-field">
            <span>Benchmark runs</span>
            <input type="number" min="1" max="10" step="1" value={runs} onChange={(event) => setRuns(event.target.value)} disabled={running} />
          </label>
          <label className="select-field">
            <span>Experiment name</span>
            <input type="text" placeholder="Optional" value={experimentName} onChange={(event) => setExperimentName(event.target.value)} disabled={running} />
          </label>
          {history.length > 0 && (
            <label className="select-field">
              <span>Saved experiments</span>
              <select value={selectedExperimentId} onChange={(event) => void selectExperiment(event.target.value)} disabled={running || loadingResult}>
                {history.map((experiment) => <option value={experiment.experiment_id} key={experiment.experiment_id}>{experiment.dataset_name} · {new Date(experiment.timestamp).toLocaleString()}</option>)}
              </select>
            </label>
          )}
          <button type="submit" disabled={running}>{running ? "Running…" : <><Icon name="research" size={16} />Run experiment</>}</button>
        </form>
      </section>

      {error && <p className="error-message"><Icon name="alert" size={16} />{error}</p>}
      {loadingResult && <p className="route-loading"><span className="spinner" />Loading</p>}
      {result && !loadingResult && <ResultView result={result} />}
    </main>
  );
}
