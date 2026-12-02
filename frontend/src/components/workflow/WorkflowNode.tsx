import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Icon, type IconName } from "../ui/Icon";

type WorkflowNodeData = { label: string; category: string; status: string; required: boolean };

const categoryIcon = (category: string): IconName => {
  const c = category.toLowerCase();
  if (c.includes("model") || c.includes("train") || c.includes("machine") || c.includes("learning")) return "models";
  if (c.includes("eval")) return "evaluation";
  if (c.includes("explain")) return "explain";
  if (c.includes("business") || c.includes("priorit")) return "priorities";
  if (c.includes("profil") || c.includes("eda") || c.includes("analysis")) return "intelligence";
  if (c.includes("input") || c.includes("ingest") || c.includes("load")) return "upload";
  if (c.includes("output") || c.includes("report")) return "report";
  return "configure";
};

export default function WorkflowNode({ data }: NodeProps) {
  const node = data as WorkflowNodeData;
  const status = node.status.toLowerCase();
  const category = node.category.replaceAll("_", " ");
  return <div className={`workflow-node status-${status}`}>
    <Handle type="target" position={Position.Left} className="workflow-handle" />
    <div className="workflow-node-topline"><span className="workflow-node-icon"><Icon name={categoryIcon(node.category)} size={15} /></span><span className="workflow-node-status">{node.required ? "Core" : status}</span></div>
    <strong>{node.label}</strong>
    <small>{category}</small>
    <Handle type="source" position={Position.Right} className="workflow-handle" />
  </div>;
}
