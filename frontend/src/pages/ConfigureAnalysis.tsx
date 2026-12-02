import { AxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import ConfigurationSummary from "../components/configuration/ConfigurationSummary";
import Loading from "../components/common/Loading";
import {
  getBusinessObjectives,
  getTargetCandidates,
  saveConfiguration,
} from "../services/configurationService";
import type {
  AnalysisConfiguration,
  BusinessObjective,
  TargetCandidate,
} from "../types/configuration";
import { PageHeader } from "../components/ui/kit";
import { Icon } from "../components/ui/Icon";

function errorMessage(cause: unknown): string {
  if (cause instanceof AxiosError) {
    const body = cause.response?.data as { error?: string; details?: string[] } | undefined;
    return body?.details?.join(" ") ?? body?.error ?? "Unable to save the configuration.";
  }
  return "Unable to load or save the configuration.";
}

function humanize(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ConfigureAnalysis() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const [objectives, setObjectives] = useState<BusinessObjective[]>([]);
  const [candidates, setCandidates] = useState<TargetCandidate[]>([]);
  const [objectiveId, setObjectiveId] = useState("");
  const [targetColumn, setTargetColumn] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configuration, setConfiguration] = useState<AnalysisConfiguration | null>(null);

  useEffect(() => {
    if (!datasetId) return;
    Promise.all([getBusinessObjectives(), getTargetCandidates(datasetId)])
      .then(([loadedObjectives, loadedCandidates]) => {
        setObjectives(loadedObjectives);
        setCandidates(loadedCandidates);
      })
      .catch((cause) => setError(errorMessage(cause)))
      .finally(() => setLoading(false));
  }, [datasetId]);

  const objective = useMemo(
    () => objectives.find((item) => item.id === objectiveId),
    [objectiveId, objectives],
  );
  const selectedTarget = candidates.find((item) => item.column === targetColumn);
  const targetRequired = objective?.target_requirement === "required";
  const canSave = Boolean(objective && (!targetRequired || targetColumn) && !saving);

  const save = async () => {
    if (!datasetId || !objective) return;
    setSaving(true);
    setError(null);
    try {
      setConfiguration(await saveConfiguration(datasetId, {
        business_objective: objective.id,
        target_column: objective.target_requirement === "none" ? null : targetColumn || null,
      }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="page"><Loading /></main>;

  return (
    <main className="page configuration-page">
      <PageHeader stage="Stage 02 · Problem framing" title="Configure analysis" />
      {error && <p className="error-message" role="alert"><Icon name="alert" size={16} />{error}</p>}

      <section>
        <h2>Business objective</h2>
        <div className="objective-grid">
          {objectives.map((item) => (
            <button type="button" key={item.id} className={objectiveId === item.id ? "objective-card selected" : "objective-card"} onClick={() => { setObjectiveId(item.id); setTargetColumn(""); setConfiguration(null); }}>
              <strong>{item.label}</strong><span>{item.description}</span><small>Target {item.target_requirement}</small>
            </button>
          ))}
        </div>
      </section>

      {objective && (
        <section className="configuration-panel">
          <h2>Target column</h2>
          {objective.target_requirement === "none" ? (
            <p>Not required · <strong>Clustering</strong></p>
          ) : (
            <>
              <label className="select-field" htmlFor="target-column">
                <span>Column</span>
                <select id="target-column" value={targetColumn} onChange={(event) => setTargetColumn(event.target.value)}>
                  <option value="">{objective.target_requirement === "optional" ? "No target selected" : "Select a target"}</option>
                  {candidates.map((candidate) => <option key={candidate.column} value={candidate.column}>{candidate.column} — {candidate.target_suitability}</option>)}
                </select>
              </label>
              {selectedTarget && <article className="target-details">
                <h3>{selectedTarget.column}</h3>
                <p>{humanize(selectedTarget.detected_type)} · {selectedTarget.unique_count} unique values · {selectedTarget.missing_percentage.toFixed(2)}% missing</p>
                <p>Suitability <strong>{humanize(selectedTarget.target_suitability)}</strong></p>
                <p>Suggested task <strong>{humanize(selectedTarget.suggested_problem_type)}</strong></p>
                {selectedTarget.reasons.map((reason) => <p key={reason}>{reason}</p>)}
                {selectedTarget.warnings.map((warning) => <p className="configuration-warning" key={warning}><Icon name="alert" size={16} />{warning}</p>)}
              </article>}
            </>
          )}
          <section className="confirmation-box">
            <h3>Summary</h3>
            <p>Objective <strong>{objective.label}</strong></p>
            <p>Target <strong>{objective.target_requirement === "none" ? "Not required" : targetColumn || "—"}</strong></p>
            <p>Problem type <strong>{objective.target_requirement === "none" ? "Clustering" : selectedTarget ? humanize(selectedTarget.suggested_problem_type) : objective.target_requirement === "optional" && !targetColumn ? "Business Analysis" : "—"}</strong></p>
          </section>
          <button type="button" onClick={() => void save()} disabled={!canSave}>{saving ? "Saving…" : <><Icon name="check" size={16} />Save configuration</>}</button>
        </section>
      )}
      {configuration && <ConfigurationSummary configuration={configuration} />}
    </main>
  );
}
