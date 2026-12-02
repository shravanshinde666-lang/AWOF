import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import NodeDetails from "../components/workflow/NodeDetails";
import WorkflowGraph from "../components/workflow/WorkflowGraph";
import { getPrunedWorkflow, pruneWorkflow } from "../services/executionService";
import { generateWorkflow, getWorkflow } from "../services/workflowService";
import type { WorkflowNode, WorkflowResult } from "../types/workflow";
import { Badge, PageHeader } from "../components/ui/kit";
import { Icon } from "../components/ui/Icon";

type PruningEvidence = {
  node_id: string;
  reason: string;
};

type PrunedWorkflow = {
  pruned_workflow_id: string;
  algorithm: string;
  algorithm_version: string;
  nodes: WorkflowNode[];
  edges: WorkflowResult["edges"];
  execution_order: string[];
  pruned_nodes: PruningEvidence[];
  summary: Record<string, number>;
  validation: WorkflowResult["validation"];
};

export default function Workflow() {
  const { datasetId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();
  const [workflow, setWorkflow] = useState<WorkflowResult | null>(null);
  const [optimized, setOptimized] = useState<PrunedWorkflow | null>(null);
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  useEffect(() => {
    if (!datasetId) return;
    const id = datasetId;
    let active = true;

    async function load() {
      try {
        const current = await getWorkflow(id).catch(() => generateWorkflow(id));
        if (!active) return;
        setWorkflow(current);

        try {
          const previousOptimization = await getPrunedWorkflow(id);
          if (active) setOptimized(previousOptimization);
        } catch {
          // Optimization is optional until the user requests it.
        }
      } catch {
        if (active) setError("Workflow unavailable.");
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [datasetId]);

  async function optimize() {
    if (!datasetId) return;
    setIsOptimizing(true);
    setActionError(null);
    try {
      setOptimized(await pruneWorkflow(datasetId));
      setSelectedNode(null);
    } catch {
      setActionError("Unable to optimize the workflow. Please try again.");
    } finally {
      setIsOptimizing(false);
    }
  }

  if (error) return <main className="page"><p className="error-message"><Icon name="alert" size={16} />{error}</p></main>;
  if (!workflow) return <main className="page route-loading"><span className="spinner" />Generating workflow</main>;

  const displayedWorkflow: WorkflowResult = optimized
    ? {
        ...workflow,
        workflow_id: optimized.pruned_workflow_id,
        algorithm: optimized.algorithm,
        algorithm_version: optimized.algorithm_version,
        nodes: optimized.nodes,
        edges: optimized.edges,
        execution_order: optimized.execution_order,
        summary: { ...workflow.summary, ...optimized.summary },
        validation: optimized.validation,
      }
    : workflow;

  return (
    <main className="page">
      <PageHeader stage="Stage 04 · AWGA" title={optimized ? "Optimized workflow" : "Adaptive workflow"}
        subtitle={<span style={{ textTransform: "capitalize" }}>{workflow.problem_type.replaceAll("_", " ")}</span>}
        aside={<>
          <Badge tone={displayedWorkflow.validation.is_dag ? "good" : "bad"}>{displayedWorkflow.validation.is_dag ? "Valid DAG" : "Invalid DAG"}</Badge>
          {optimized
            ? <button type="button" onClick={() => navigate(`/datasets/${datasetId}/execution`)}><Icon name="execution" size={16} />Execute workflow</button>
            : <button type="button" onClick={optimize} disabled={isOptimizing}>{isOptimizing ? "Optimizing…" : <><Icon name="workflow" size={16} />Optimize workflow</>}</button>}
        </>} />

      <section className="stage-kpis">
        <article><span>Generated nodes</span><strong>{workflow.nodes.length}</strong></article>
        <article><span>Active nodes</span><strong>{displayedWorkflow.nodes.length}</strong></article>
        <article><span>Adaptive nodes</span><strong>{displayedWorkflow.nodes.filter(node => !node.required).length}</strong></article>
        <article><span>Pruned</span><strong>{optimized?.pruned_nodes.length ?? 0}</strong></article>
        <article><span>Dependencies</span><strong>{displayedWorkflow.edges.length}</strong></article>
      </section>
      {actionError && <p className="error-message"><Icon name="alert" size={16} />{actionError}</p>}

      <WorkflowGraph workflow={displayedWorkflow} onSelect={setSelectedNode} />
      <NodeDetails node={selectedNode} />

      <section className="ui-section">
        <div className="ui-section-head"><div><p className="ui-kicker">Topological order</p><h2>Execution order</h2></div></div>
        <ol className="order-list">
          {displayedWorkflow.execution_order.map((id) => <li key={id}>{displayedWorkflow.nodes.find((node) => node.id === id)?.label}</li>)}
        </ol>
      </section>

      {optimized && (
        <details className="evidence" open>
          <summary>Pruned nodes<span>{optimized.pruned_nodes.length}</span></summary>
          <div>
            {optimized.pruned_nodes.length === 0
              ? <p>None</p>
              : optimized.pruned_nodes.map((node) => <p key={node.node_id}><b>{node.node_id}</b> · {node.reason}</p>)}
          </div>
        </details>
      )}

      <details className="evidence">
        <summary>Excluded by AWGA<span>{workflow.excluded_capabilities.length}</span></summary>
        <div>{workflow.excluded_capabilities.map((capability) => <p key={capability.capability_id}><b>{capability.capability_id}</b> · {capability.decision} · {capability.reason}</p>)}</div>
      </details>
    </main>
  );
}
