import type { Edge, FileNode } from "@repolens/shared";

/** Build an internal (in-repo) file adjacency list from import edges. */
function internalAdjacency(edges: readonly Edge[]): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (e.kind !== "imports" || e.external) continue;
    (adj.get(e.from) ?? adj.set(e.from, []).get(e.from)!).push(e.to);
  }
  return adj;
}

/**
 * Find circular import dependencies using Tarjan's strongly-connected-components
 * algorithm (iterative, so it survives deep graphs without blowing the stack).
 * Any SCC with more than one node — or a node that imports itself — is a cycle.
 * Returns each cycle as a list of file ids.
 */
export function findCircularDependencies(edges: readonly Edge[]): string[][] {
  const adj = internalAdjacency(edges);
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  let counter = 0;

  const nodes = new Set<string>();
  for (const [from, tos] of adj) {
    nodes.add(from);
    for (const t of tos) nodes.add(t);
  }

  for (const start of nodes) {
    if (index.has(start)) continue;
    // Iterative Tarjan: frame tracks the next neighbour to visit.
    const work: Array<{ node: string; i: number }> = [{ node: start, i: 0 }];
    index.set(start, counter);
    low.set(start, counter);
    counter++;
    stack.push(start);
    onStack.add(start);

    while (work.length > 0) {
      const frame = work[work.length - 1]!;
      const neighbours = adj.get(frame.node) ?? [];
      if (frame.i < neighbours.length) {
        const next = neighbours[frame.i++]!;
        if (!index.has(next)) {
          index.set(next, counter);
          low.set(next, counter);
          counter++;
          stack.push(next);
          onStack.add(next);
          work.push({ node: next, i: 0 });
        } else if (onStack.has(next)) {
          low.set(frame.node, Math.min(low.get(frame.node)!, index.get(next)!));
        }
      } else {
        if (low.get(frame.node) === index.get(frame.node)) {
          const scc: string[] = [];
          let w: string;
          do {
            w = stack.pop()!;
            onStack.delete(w);
            scc.push(w);
          } while (w !== frame.node);
          const selfLoop = (adj.get(frame.node) ?? []).includes(frame.node);
          if (scc.length > 1 || selfLoop) cycles.push(scc.reverse());
        }
        work.pop();
        if (work.length > 0) {
          const parent = work[work.length - 1]!;
          low.set(parent.node, Math.min(low.get(parent.node)!, low.get(frame.node)!));
        }
      }
    }
  }
  return cycles;
}

const ENTRY_RE =
  /(?:^|\/)(?:index|main|app|server|cli|__init__|manage|setup)\.[cm]?[jt]sx?$|(?:^|\/)(?:main\.py|main\.go|main\.rs)$/i;

export interface UnusedFileOptions {
  /** Extra entry-point paths (e.g. from package.json `bin`/`main`). */
  entryPoints?: readonly string[];
}

/**
 * File-level dead-code detection: source files that are never imported by any
 * other in-repo file and are not plausible entry points. Symbol-level dead code
 * (unused exports) arrives once the call graph lands in a later phase.
 */
export function findUnusedFiles(
  files: readonly FileNode[],
  edges: readonly Edge[],
  options: UnusedFileOptions = {},
): FileNode[] {
  const imported = new Set<string>();
  for (const e of edges) {
    if (e.kind === "imports" && !e.external) imported.add(e.to);
  }
  const entry = new Set(options.entryPoints ?? []);
  return files.filter(
    (f) =>
      f.role === "source" &&
      !imported.has(f.id) &&
      !entry.has(f.path) &&
      !ENTRY_RE.test(f.path),
  );
}

export interface DependencyStat {
  fileId: string;
  fanIn: number;
  fanOut: number;
}

export interface DependencyStats {
  perFile: DependencyStat[];
  /** External module specifier → number of importing files. */
  external: Array<{ name: string; count: number }>;
}

/** Fan-in/fan-out per file plus a ranked list of external dependencies. */
export function dependencyStats(
  files: readonly FileNode[],
  edges: readonly Edge[],
): DependencyStats {
  const fanIn = new Map<string, number>();
  const fanOut = new Map<string, number>();
  const external = new Map<string, number>();
  const externalSeen = new Set<string>(); // (from|name) to count each file once

  for (const e of edges) {
    if (e.kind !== "imports") continue;
    fanOut.set(e.from, (fanOut.get(e.from) ?? 0) + 1);
    if (e.external) {
      const key = `${e.from}|${e.to}`;
      if (!externalSeen.has(key)) {
        externalSeen.add(key);
        external.set(e.to, (external.get(e.to) ?? 0) + 1);
      }
    } else {
      fanIn.set(e.to, (fanIn.get(e.to) ?? 0) + 1);
    }
  }

  return {
    perFile: files.map((f) => ({
      fileId: f.id,
      fanIn: fanIn.get(f.id) ?? 0,
      fanOut: fanOut.get(f.id) ?? 0,
    })),
    external: [...external.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}
