import type { AnalysisConfiguration } from "../../types/configuration";
import { useNavigate } from "react-router-dom";
import { Icon } from "../ui/Icon";

export default function ConfigurationSummary({ configuration }: { configuration: AnalysisConfiguration }) {
  const navigate = useNavigate();
  return (
    <section className="configuration-summary">
      <h2>Configuration saved</h2>
      <dl>
        <div><dt>Objective</dt><dd>{configuration.business_objective.label}</dd></div>
        <div><dt>Target</dt><dd>{configuration.target?.column ?? "Not required"}</dd></div>
        <div><dt>Problem type</dt><dd>{configuration.problem_type.replaceAll("_", " ")}</dd></div>
        <div><dt>Status</dt><dd>{configuration.valid ? "Ready" : "Needs review"}</dd></div>
      </dl>
      {configuration.warnings.map((warning) => <p className="configuration-warning" key={warning}><Icon name="alert" size={16} />{warning}</p>)}
      <button type="button" onClick={() => navigate(`/datasets/${configuration.dataset_id}/capabilities`)}>Run capability analysis<Icon name="arrowRight" size={16} /></button>
    </section>
  );
}
