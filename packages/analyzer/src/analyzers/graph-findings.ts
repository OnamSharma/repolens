import type { ProjectAnalysisInput, ProjectAnalyzer, ProjectContribution } from "@repolens/core";
import type { Finding } from "@repolens/shared";
import { findCircularDependencies, findUnusedFiles } from "@repolens/graph";
import { findingId } from "../util.js";

/**
 * Turns graph queries into findings: circular import chains and source files
 * that nothing imports. These are deterministic structural facts — the AI layer
 * later explains them, but detection never needs a model.
 */
export const deadCodeAnalyzer: ProjectAnalyzer = {
  id: "dead-code",

  analyzeProject({ graph }: ProjectAnalysisInput): ProjectContribution {
    const findings: Finding[] = [];

    for (const cycle of findCircularDependencies(graph.edges)) {
      findings.push({
        id: findingId(["cycle", ...cycle]),
        kind: "circular-dependency",
        severity: "medium",
        rule: "graph/circular-dependency",
        title: `Circular dependency across ${cycle.length} files`,
        description: `These files form an import cycle: ${cycle.join(" → ")} → ${cycle[0]}.`,
        recommendation:
          "Break the cycle by extracting the shared code into a third module or inverting one dependency.",
        confidence: 1,
      });
    }

    for (const file of findUnusedFiles(graph.files, graph.edges)) {
      findings.push({
        id: findingId(["dead-file", file.path]),
        kind: "dead-code",
        severity: "low",
        rule: "graph/unused-file",
        title: "Possibly unused source file",
        description: `\`${file.path}\` is not imported by any other file and is not a recognised entry point.`,
        path: file.path,
        recommendation: "Confirm it is unreachable (not a dynamic import or entry point), then remove it.",
        confidence: 0.7,
      });
    }

    return { findings };
  },
};

/** Package name from an import specifier, or undefined for builtins/relatives. */
function packageName(specifier: string): string | undefined {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("node:")) {
    return undefined;
  }
  const parts = specifier.split("/");
  if (specifier.startsWith("@")) return parts[1] ? `${parts[0]}/${parts[1]}` : parts[0];
  return parts[0];
}

/** Dependencies declared in package.json but never imported anywhere. */
export const unusedDependencyAnalyzer: ProjectAnalyzer = {
  id: "unused-dependencies",

  async analyzeProject(input: ProjectAnalysisInput): Promise<ProjectContribution> {
    const raw = await input.readFile("package.json");
    if (!raw) return {};
    let pkg: { dependencies?: Record<string, string> };
    try {
      pkg = JSON.parse(raw);
    } catch {
      return {};
    }
    const declared = Object.keys(pkg.dependencies ?? {});
    if (declared.length === 0) return {};

    const used = new Set<string>();
    for (const edge of input.graph.edges) {
      if (edge.kind === "imports" && edge.external) {
        const name = packageName(edge.to);
        if (name) used.add(name);
      }
    }

    const findings: Finding[] = [];
    for (const dep of declared) {
      if (used.has(dep)) continue;
      findings.push({
        id: findingId(["unused-dep", dep]),
        kind: "unused-dependency",
        severity: "low",
        rule: "deps/unused-dependency",
        title: `Unused dependency "${dep}"`,
        description: `"${dep}" is declared in package.json dependencies but never imported in scanned source.`,
        recommendation:
          "Remove it if truly unused, or confirm it is required at runtime (dynamic import, CLI, or config-only).",
        confidence: 0.6,
      });
    }
    return { findings };
  },
};
