import type { RepoGraph } from "@repolens/shared";
import { escapeLabel, safeId } from "./util.js";

/**
 * High-level architecture diagram: modules grouped into subgraphs by their
 * top-level directory, with cross-group dependency edges. Gives a "how the
 * system is laid out" view rather than a raw import dump.
 */
export function architectureDiagram(graph: RepoGraph): string {
  const fileToModule = new Map<string, string>();
  for (const m of graph.modules) for (const f of m.fileIds) fileToModule.set(f, m.id);
  const modulePath = new Map<string, string>(graph.modules.map((m) => [m.id, m.path]));
  const nodeId = (id: string): string => safeId(modulePath.get(id) ?? id);

  const topOf = (path: string): string => {
    const seg = path.split("/")[0];
    return seg && seg !== path ? seg : path || "(root)";
  };

  // Group modules by top-level segment.
  const groups = new Map<string, { id: string; name: string }[]>();
  for (const m of graph.modules) {
    const top = topOf(m.path);
    const list = groups.get(top) ?? groups.set(top, []).get(top)!;
    list.push({ id: m.id, name: m.name || m.path || "(root)" });
  }

  const lines = ["flowchart TB"];
  for (const [top, mods] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  subgraph ${safeId(top)}["${escapeLabel(top)}"]`);
    for (const mod of mods) {
      lines.push(`    ${nodeId(mod.id)}["${escapeLabel(mod.name)}"]`);
    }
    lines.push("  end");
  }

  // Cross-module edges (deduplicated).
  const seen = new Set<string>();
  for (const e of graph.edges) {
    if (e.kind !== "imports" || e.external) continue;
    const from = fileToModule.get(e.from);
    const to = fileToModule.get(e.to);
    if (!from || !to || from === to) continue;
    const key = `${from} ${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`  ${nodeId(from)} --> ${nodeId(to)}`);
  }

  return lines.join("\n");
}
