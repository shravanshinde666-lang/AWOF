/* AWOF icon set: 24px grid, 1.6 stroke, rounded caps. Drawn for this product; no emoji or font glyphs. */
import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "overview" | "upload" | "intelligence" | "configure" | "capabilities" | "workflow"
  | "execution" | "models" | "evaluation" | "explain" | "priorities" | "research"
  | "report" | "history" | "plus" | "arrowRight" | "arrowLeft" | "check" | "dot"
  | "download" | "alert" | "search" | "file" | "refresh" | "print" | "chevronRight";

const paths: Record<IconName, ReactNode> = {
  overview: <><rect x="3.5" y="3.5" width="7" height="9" rx="1.6" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.6" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.6" /><rect x="3.5" y="15.5" width="7" height="5" rx="1.6" /></>,
  upload: <><path d="M12 15V4.5" /><path d="m7.5 9 4.5-4.5L16.5 9" /><path d="M4 14.5v3.2A2.3 2.3 0 0 0 6.3 20h11.4a2.3 2.3 0 0 0 2.3-2.3v-3.2" /></>,
  intelligence: <><path d="M4 20V10" /><path d="M9 20V5" /><path d="M14 20v-7" /><circle cx="17.5" cy="7.5" r="3" /><path d="m19.7 9.7 1.8 1.8" /><path d="M3 20.5h18" /></>,
  configure: <><path d="M4 7h9" /><path d="M17 7h3" /><circle cx="15" cy="7" r="2" /><path d="M4 17h3" /><path d="M11 17h9" /><circle cx="9" cy="17" r="2" /></>,
  capabilities: <><path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0" /><path d="m12 13.5 3.8-4.3" /><circle cx="12" cy="13.5" r="1.6" /><path d="M7.5 20.5h9" /></>,
  workflow: <><rect x="3" y="4" width="6" height="5" rx="1.4" /><rect x="15" y="4" width="6" height="5" rx="1.4" /><rect x="9" y="15" width="6" height="5" rx="1.4" /><path d="M9 6.5h6" /><path d="M6 9v2.5a2 2 0 0 0 2 2h1.5" /><path d="M18 9v2.5a2 2 0 0 1-2 2h-1.5" /><path d="M12 13.5V15" /></>,
  execution: <><circle cx="12" cy="12" r="8.5" /><path d="M10 8.8v6.4l5.2-3.2Z" /></>,
  models: <><path d="m12 3.5 8 4.5-8 4.5-8-4.5Z" /><path d="m4 12 8 4.5 8-4.5" /><path d="m4 16 8 4.5 8-4.5" /></>,
  evaluation: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.8" /><circle cx="12" cy="12" r="1.2" /></>,
  explain: <><path d="M2.8 12S6.2 5.5 12 5.5 21.2 12 21.2 12 17.8 18.5 12 18.5 2.8 12 2.8 12Z" /><circle cx="12" cy="12" r="3" /></>,
  priorities: <><path d="M5 21V4" /><path d="M5 4.5h11.5l-2.3 4 2.3 4H5" /></>,
  research: <><path d="M9.5 3.5h5" /><path d="M10.5 3.5v5.2L5 18.2A1.6 1.6 0 0 0 6.4 20.5h11.2a1.6 1.6 0 0 0 1.4-2.3l-5.5-9.5V3.5" /><path d="M7.4 14.5h9.2" /></>,
  report: <><path d="M14 3.5H7.2A2.2 2.2 0 0 0 5 5.7v12.6a2.2 2.2 0 0 0 2.2 2.2h9.6a2.2 2.2 0 0 0 2.2-2.2V8.5Z" /><path d="M14 3.5v5h5" /><path d="M8.5 13h7" /><path d="M8.5 16.5h4.5" /></>,
  history: <><path d="M3.8 12a8.2 8.2 0 1 0 2.4-5.8" /><path d="M3.5 4v4.2h4.2" /><path d="M12 7.5V12l3 2" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  arrowLeft: <><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></>,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  dot: <circle cx="12" cy="12" r="3.5" />,
  download: <><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M4.5 20h15" /></>,
  alert: <><path d="M12 4 2.8 19.5h18.4Z" /><path d="M12 10v4" /><path d="M12 17h.01" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  file: <><path d="M14 3.5H7.2A2.2 2.2 0 0 0 5 5.7v12.6a2.2 2.2 0 0 0 2.2 2.2h9.6a2.2 2.2 0 0 0 2.2-2.2V8.5Z" /><path d="M14 3.5v5h5" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14.6-4.4" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.6 4.4" /><path d="M20 20v-4h-4" /></>,
  print: <><path d="M7 8V3.5h10V8" /><rect x="3.5" y="8" width="17" height="8.5" rx="2" /><path d="M7 14h10v6.5H7Z" /></>,
};

export function Icon({ name, size = 18, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="icon" {...rest}>
      {paths[name]}
    </svg>
  );
}

/* Brand mark "Optimisation orbit": an open loop that ends in a node, around a fixed core.
 * `reverse` drops the navy disc for use on midnight surfaces (report cover). */
export function BrandMark({ size = 34, reverse = false }: { size?: number; reverse?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="brand-mark">
      {!reverse && <circle cx="16" cy="16" r="15" fill="#22396F" />}
      <path d="M23.8 11.5A9 9 0 1 0 25 16" fill="none" stroke="#FCF1D0" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="25" cy="16" r="2.6" fill="#FCF1D0" />
      <circle cx="16" cy="16" r="3.2" fill="#FCF1D0" />
    </svg>
  );
}
