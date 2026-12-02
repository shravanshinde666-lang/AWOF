import { useEffect, useState } from "react";
import { getInferenceSchema, predictLive } from "../../services/explainabilityService";
import type {
  CounterfactualItem,
  InferenceSchemaResponse,
  PredictionResponse,
} from "../../types/explainability";
import { Icon } from "../ui/Icon";

interface Props {
  datasetId: string;
}

export default function InferencePlayground({ datasetId }: Props) {
  const [schema, setSchema] = useState<InferenceSchemaResponse | null>(null);
  const [inputs, setInputs] = useState<Record<string, string | number | null>>({});
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getInferenceSchema(datasetId)
      .then((loaded) => {
        if (!active) return;
        setSchema(loaded);
        const initial: Record<string, string | number | null> = {};
        for (const feat of loaded.features) {
          initial[feat.name] = feat.default_value;
        }
        if (loaded.sample_rows.length > 0) {
          Object.assign(initial, loaded.sample_rows[0].values);
        }
        setInputs(initial);
        return predictLive(datasetId, initial);
      })
      .then((pred) => {
        if (active && pred) setPrediction(pred);
      })
      .catch(() => {
        if (active) setError("Playground unavailable for this model.");
      });
    return () => {
      active = false;
    };
  }, [datasetId]);

  async function runPrediction(nextInputs: Record<string, string | number | null>) {
    setLoading(true);
    setError(null);
    try {
      const result = await predictLive(datasetId, nextInputs);
      setPrediction(result);
    } catch {
      setError("Failed to compute live prediction.");
    } finally {
      setLoading(false);
    }
  }

  function handleLoadSample(index: number) {
    if (!schema) return;
    const sample = schema.sample_rows.find((row) => row.row_index === index);
    if (!sample) return;
    const next = { ...inputs, ...sample.values };
    setInputs(next);
    void runPrediction(next);
  }

  function handleApplyCounterfactual(cf: CounterfactualItem) {
    const next = { ...inputs, [cf.feature]: cf.proposed_value };
    setInputs(next);
    void runPrediction(next);
  }

  if (!schema) return null;

  return (
    <section className="card inference-playground" aria-labelledby="playground-heading">
      <div className="section-heading">
        <div>
          <p className="card-kicker">Simulation</p>
          <h2 id="playground-heading">What-if playground</h2>
        </div>
        {schema.sample_rows.length > 0 && (
          <label className="select-field" htmlFor="sample-row-preset">
            <span>Sample record</span>
            <select id="sample-row-preset" defaultValue="0" onChange={(e) => handleLoadSample(Number(e.target.value))}>
              {schema.sample_rows.map((sample) => <option key={sample.row_index} value={sample.row_index}>{sample.label}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="evaluation-grid">
        <div className="card">
          <h3>Inputs</h3>
          <div className="playground-fields">
            {schema.features.map((feat) => {
              const val = inputs[feat.name] ?? feat.default_value ?? "";
              if (feat.type === "categorical" && feat.categories) {
                return (
                  <label className="select-field" key={feat.name}>
                    <span>{feat.name}</span>
                    <select value={String(val)} onChange={(e) => setInputs({ ...inputs, [feat.name]: e.target.value })}>
                      {feat.categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </label>
                );
              }
              return (
                <label className="select-field" key={feat.name}>
                  <span>{feat.name}{feat.min !== null && feat.max !== null ? <small> {feat.min} – {feat.max}</small> : null}</span>
                  <input type="number" step={feat.step ?? "any"} value={String(val)}
                    onChange={(e) => setInputs({ ...inputs, [feat.name]: e.target.value === "" ? "" : Number(e.target.value) })} />
                </label>
              );
            })}
          </div>
          <div>
            <button type="button" onClick={() => void runPrediction(inputs)} disabled={loading}>
              {loading ? "Predicting…" : <><Icon name="execution" size={16} />Predict</>}
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Outcome</h3>
          {error && <p className="error-message"><Icon name="alert" size={16} />{error}</p>}
          {prediction && <>
            <div className="ui-kpi-row">
              <article className="ui-kpi info">
                <span>Predicted {schema.target_column ?? "outcome"}</span>
                <strong>{prediction.prediction_label}</strong>
                {prediction.confidence !== null && <small>{(prediction.confidence * 100).toFixed(1)}% confidence</small>}
              </article>
            </div>
            {Object.keys(prediction.probabilities).length > 0 && (
              <div className="probability-list">
                {Object.entries(prediction.probabilities).map(([cls, prob]) => (
                  <div key={cls}><code>{cls}</code><div className="percentage-bar"><span style={{ width: `${prob * 100}%` }} /></div><b>{(prob * 100).toFixed(1)}%</b></div>
                ))}
              </div>
            )}
            <h4>Counterfactuals</h4>
            {prediction.counterfactuals.length === 0
              ? <p className="empty-state">No single-feature change flips the outcome.</p>
              : prediction.counterfactuals.map((cf) => (
                <article key={`${cf.feature}-${cf.proposed_value}`} className="counterfactual">
                  <div><strong>{cf.action_text}</strong><p>{cf.impact} · {cf.delta}</p></div>
                  <button type="button" className="ui-secondary" onClick={() => handleApplyCounterfactual(cf)}>Apply</button>
                </article>
              ))}
          </>}
        </div>
      </div>
    </section>
  );
}
