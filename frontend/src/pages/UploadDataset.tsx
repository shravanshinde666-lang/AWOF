import { AxiosError } from "axios";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import DatasetPreview from "../components/dataset/DatasetPreview";
import DatasetSummary from "../components/dataset/DatasetSummary";
import DatasetUploader from "../components/dataset/DatasetUploader";
import { type DatasetMetadata } from "../services/datasetService";
import { generateProfile } from "../services/profileService";
import { PageHeader } from "../components/ui/kit";
import { Icon } from "../components/ui/Icon";

export default function UploadDataset() {
  const [dataset, setDataset] = useState<DatasetMetadata | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const navigate = useNavigate();

  const analyzeDataset = async () => {
    if (!dataset) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      await generateProfile(dataset.dataset_id);
      navigate(`/datasets/${encodeURIComponent(dataset.dataset_id)}/intelligence`);
    } catch (cause) {
      const response = cause instanceof AxiosError
        ? (cause.response?.data as { error?: string; detail?: string } | undefined)
        : undefined;
      setAnalysisError(response?.error ?? response?.detail ?? "Unable to analyze this dataset. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="page">
      <PageHeader stage="Data ingestion" title="Upload dataset" />
      <DatasetUploader onUploaded={(uploadedDataset) => {
        setDataset(uploadedDataset);
        setAnalysisError(null);
      }} />
      {dataset && (
        <div className="dataset-results">
          <DatasetSummary dataset={dataset} />
          <DatasetPreview dataset={dataset} />
          <section className="analysis-action" aria-labelledby="analyze-heading">
            <h2 id="analyze-heading">Profile dataset</h2>
            <button type="button" onClick={() => void analyzeDataset()} disabled={analyzing}>
              {analyzing ? "Profiling…" : <>Run profile<Icon name="arrowRight" size={16} /></>}
            </button>
            {analysisError && <p className="error-message" role="alert"><Icon name="alert" size={16} />{analysisError}</p>}
          </section>
        </div>
      )}
    </main>
  );
}
