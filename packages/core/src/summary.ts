import type { FileRole, RepoGraph, SymbolKind } from "@repolens/shared";
import { dependencyStats, findCircularDependencies, findUnusedFiles } from "@repolens/graph";

export interface RepoSummary {
  name: string;
  languages: string[];
  counts: RepoGraph["meta"]["counts"];
  filesByRole: Record<string, number>;
  symbolsByKind: Record<string, number>;
  topExternalDependencies: Array<{ name: string; count: number }>;
  circularDependencies: string[][];
  unusedFiles: string[];
}

/**
 * Derive a compact, presentation-ready summary from a RepoGraph. Pure over the
 * graph — the CLI, API and web app all render the same numbers from here.
 */
export function summarize(graph: RepoGraph): RepoSummary {
  const filesByRole = tally(graph.files.map((f) => f.role as FileRole));
  const symbolsByKind = tally(graph.symbols.map((s) => s.kind as SymbolKind));
  const stats = dependencyStats(graph.files, graph.edges);
  const cycles = findCircularDependencies(graph.edges);
  const unused = findUnusedFiles(graph.files, graph.edges);

  return {
    name: graph.meta.name,
    languages: graph.meta.languages,
    counts: graph.meta.counts,
    filesByRole,
    symbolsByKind,
    topExternalDependencies: stats.external.slice(0, 10),
    circularDependencies: cycles,
    unusedFiles: unused.map((f) => f.path),
  };
}

function tally<T extends string>(values: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of values) out[v] = (out[v] ?? 0) + 1;
  return out;
}
