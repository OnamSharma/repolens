import type { RepoGraph } from "@repolens/shared";
import raw from "@/data/repograph.json";

/**
 * The analyzed repository, produced by `docgen analyze` and embedded at build
 * time. Swap this file to point the site at any repository — the whole UI is a
 * renderer over this one graph.
 */
export const graph = raw as unknown as RepoGraph;

export function severityColor(sev: string): string {
  switch (sev) {
    case "critical":
      return "#ff5c7c";
    case "high":
      return "#ff9f45";
    case "medium":
      return "#ffd15c";
    case "low":
      return "#5ca8ff";
    default:
      return "#8a92a6";
  }
}
