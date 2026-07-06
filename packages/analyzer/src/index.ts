import type { AnalyzerSet } from "@repolens/core";
import type { Finding, RepoGraph, Severity } from "@repolens/shared";
import { apiAnalyzer } from "./analyzers/api.js";
import { envAnalyzer } from "./analyzers/env.js";
import { deadCodeAnalyzer, unusedDependencyAnalyzer } from "./analyzers/graph-findings.js";
import { prismaAnalyzer } from "./analyzers/prisma.js";
import { secretsAnalyzer } from "./analyzers/secrets.js";
import { securityAnalyzer } from "./analyzers/security.js";
import { stackAnalyzer } from "./analyzers/stack.js";

export * from "./util.js";
export { secretsAnalyzer } from "./analyzers/secrets.js";
export { securityAnalyzer } from "./analyzers/security.js";
export { envAnalyzer } from "./analyzers/env.js";
export { apiAnalyzer } from "./analyzers/api.js";
export { stackAnalyzer } from "./analyzers/stack.js";
export { prismaAnalyzer } from "./analyzers/prisma.js";
export { deadCodeAnalyzer, unusedDependencyAnalyzer } from "./analyzers/graph-findings.js";

/**
 * The full deterministic analyzer suite, ready to inject into the engine.
 * File analyzers run during the read pass; project analyzers run once after the
 * graph is built.
 */
export function createDefaultAnalyzers(): AnalyzerSet {
  return {
    file: [secretsAnalyzer, securityAnalyzer, envAnalyzer, apiAnalyzer],
    project: [stackAnalyzer, prismaAnalyzer, deadCodeAnalyzer, unusedDependencyAnalyzer],
  };
}

const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"];

export interface FindingsSummary {
  total: number;
  bySeverity: Record<Severity, number>;
  byKind: Record<string, number>;
  /** Findings sorted most-severe first, then by confidence. */
  ranked: Finding[];
}

/** Group and rank a graph's findings for the security/report views. */
export function summarizeFindings(graph: RepoGraph): FindingsSummary {
  const bySeverity: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
  const byKind: Record<string, number> = {};
  for (const f of graph.findings) {
    bySeverity[f.severity]++;
    byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;
  }
  const ranked = [...graph.findings].sort(
    (a, b) =>
      SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
      b.confidence - a.confidence,
  );
  return { total: graph.findings.length, bySeverity, byKind, ranked };
}
