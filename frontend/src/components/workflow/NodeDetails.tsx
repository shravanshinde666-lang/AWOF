import type { WorkflowNode } from "../../types/workflow";

export default function NodeDetails({ node }: { node: WorkflowNode | null }) {
  if (!node) return null;
  return <section className="node-details">
    <h3>{node.label}</h3>
    <div><span>Category</span><b style={{ textTransform: "capitalize" }}>{node.category.replaceAll("_", " ")}</b></div>
    <div><span>Capability</span><b>{node.capability_id ?? "Core node"}</b></div>
    <div><span>Dependencies</span><b>{node.dependencies.join(", ") || "None"}</b></div>
    <div><span>Reason</span><b>{node.reason}</b></div>
  </section>;
}
