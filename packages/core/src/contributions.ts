import type { EnvVar, RepoGraph, StackFacts } from "@repolens/shared";
import type { FileContribution, ProjectContribution } from "./analyzer-types.js";

/**
 * Merge env-var observations by name: union their `usedIn` sites and prefer the
 * richest metadata (a declared default/description from `.env.example` beats a
 * bare `process.env.X` usage). Keeps a single authoritative row per variable.
 */
export function mergeEnvVars(existing: EnvVar[], incoming: readonly EnvVar[]): void {
  const byName = new Map(existing.map((e) => [e.name, e] as const));
  for (const next of incoming) {
    const prev = byName.get(next.name);
    if (!prev) {
      const copy = { ...next, usedIn: [...new Set(next.usedIn)] };
      existing.push(copy);
      byName.set(next.name, copy);
      continue;
    }
    prev.usedIn = [...new Set([...prev.usedIn, ...next.usedIn])];
    prev.secret = prev.secret || next.secret;
    prev.description ??= next.description;
    prev.default ??= next.default;
    prev.example ??= next.example;
    // A variable declared without a default in an example file is optional.
    if (next.required === false) prev.required = false;
  }
}

/** Fold a per-file analyzer's output into the graph in place. */
export function applyFileContribution(graph: RepoGraph, c: FileContribution): void {
  if (c.findings?.length) graph.findings.push(...c.findings);
  if (c.apis?.length) graph.apis.push(...c.apis);
  if (c.env?.length) mergeEnvVars(graph.env, c.env);
}

/** Fold a project-level analyzer's output into the graph in place. */
export function applyProjectContribution(graph: RepoGraph, c: ProjectContribution): void {
  if (c.findings?.length) graph.findings.push(...c.findings);
  if (c.apis?.length) graph.apis.push(...c.apis);
  if (c.data?.length) graph.data.push(...c.data);
  if (c.env?.length) mergeEnvVars(graph.env, c.env);
  if (c.stack) mergeStack(graph.stack, c.stack);
}

function mergeStack(target: StackFacts, patch: Partial<StackFacts>): void {
  for (const [key, value] of Object.entries(patch) as [keyof StackFacts, unknown][]) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      const current = target[key] as unknown[];
      (target[key] as unknown[]) = [...current, ...value];
    } else {
      (target[key] as unknown) = value;
    }
  }
}
