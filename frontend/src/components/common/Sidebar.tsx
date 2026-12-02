import { Link, useLocation } from "react-router-dom";
import { BrandMark, Icon, type IconName } from "../ui/Icon";

type NavItem = { label: string; icon: IconName; to: string };

export const analysisStages: NavItem[] = [
  { label: "Intelligence", icon: "intelligence", to: "intelligence" },
  { label: "Configure", icon: "configure", to: "configure" },
  { label: "Capabilities", icon: "capabilities", to: "capabilities" },
  { label: "Workflow", icon: "workflow", to: "workflow" },
  { label: "Execution", icon: "execution", to: "execution" },
  { label: "Models", icon: "models", to: "models" },
  { label: "Evaluation", icon: "evaluation", to: "evaluation" },
  { label: "Explainability", icon: "explain", to: "explainability" },
  { label: "Priorities", icon: "priorities", to: "business" },
  { label: "Research", icon: "research", to: "research" },
];

const outputs: NavItem[] = [
  { label: "Report", icon: "report", to: "report" },
  { label: "History", icon: "history", to: "history" },
];

export default function Sidebar() {
  const location = useLocation();
  const datasetId = location.pathname.match(/^\/datasets\/([^/]+)/)?.[1];
  const stageLink = (item: NavItem, index?: number) => {
    const active = location.pathname.endsWith(`/${item.to}`);
    if (!datasetId) {
      return <span className="sidebar-link disabled" key={item.to} aria-disabled="true">
        <Icon name={item.icon} />{item.label}{index !== undefined && <em>{String(index + 1).padStart(2, "0")}</em>}
      </span>;
    }
    return <Link className={active ? "sidebar-link active" : "sidebar-link"} to={`/datasets/${datasetId}/${item.to}`} key={item.to} aria-current={active ? "page" : undefined}>
      <Icon name={item.icon} />{item.label}{index !== undefined && <em>{String(index + 1).padStart(2, "0")}</em>}
    </Link>;
  };

  return <aside className="sidebar">
    <Link className="sidebar-brand" to="/">
      <BrandMark size={32} />
      <span><strong>AWOF</strong><small>Adaptive Workflow Framework</small></span>
    </Link>
    <nav className="sidebar-nav" aria-label="Application navigation">
      <p className="sidebar-group">Workspace</p>
      <Link className={location.pathname === "/" ? "sidebar-link active" : "sidebar-link"} to="/"><Icon name="overview" />Overview</Link>
      <Link className={location.pathname === "/upload" ? "sidebar-link active" : "sidebar-link"} to="/upload"><Icon name="upload" />Upload dataset</Link>
      <p className="sidebar-group">Analysis</p>
      {analysisStages.map((item, index) => stageLink(item, index))}
      <p className="sidebar-group">Output</p>
      {outputs.map((item) => stageLink(item))}
    </nav>
  </aside>;
}
