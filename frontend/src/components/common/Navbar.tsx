import { Link, useLocation } from "react-router-dom";
import { Icon } from "../ui/Icon";
import { analysisStages } from "./Sidebar";

const extra: Record<string, string> = { report: "Report", history: "History" };

export default function Navbar() {
  const { pathname } = useLocation();
  const segment = pathname.split("/").filter(Boolean).at(-1) ?? "";
  const stageIndex = analysisStages.findIndex((stage) => stage.to === segment);
  const inProject = pathname.startsWith("/datasets/");
  const current = pathname === "/" ? "Overview"
    : pathname === "/upload" ? "Upload dataset"
      : stageIndex >= 0 ? analysisStages[stageIndex].label : extra[segment] ?? "";

  return (
    <header className="app-header">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Workspace</Link>
        {inProject && <><Icon name="chevronRight" size={14} /><span>Analysis</span></>}
        {current && pathname !== "/" && <><Icon name="chevronRight" size={14} /><b>{current}</b></>}
      </nav>
      <div className="header-actions">
        {stageIndex >= 0 && <span className="stage-counter">Stage {String(stageIndex + 1).padStart(2, "0")} of {analysisStages.length}</span>}
        <Link className="button" to="/upload"><Icon name="plus" size={16} />New analysis</Link>
      </div>
    </header>
  );
}
