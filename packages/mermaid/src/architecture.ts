import type { RepoGraph } from "@repolens/shared";
import { buildGroupClasses, escapeLabel, safeId } from "./util.js";

/**
 * High-level architecture diagram: source modules grouped into subgraphs by
 * their top-level directory, coloured by group, with cross-module dependency
 * edges. Gives a "how the system is laid out" view rather than a raw import
 * dump. Config/doc-only folders are excluded so the picture is about code.
 */
export function architectureDiagram(graph: RepoGraph): string {
  const sourceFileIds = new Set(
    graph.files.filter((f) => f.role === "source").map((f) => f.id),
  );
  const modules = graph.modules.filter((m) => m.fileIds.some((id) => sourceFileIds.has(id)));
  const moduleIds = new Set<string>(modules.map((m) => m.id));

  const fileToModule = new Map<string, string>();
  for (const m of modules) for (const f of m.fileIds) fileToModule.set(f, m.id);
  const modulePath = new Map<string, string>(modules.map((m) => [m.id, m.path]));
  const nodeId = (id: string): string => safeId(modulePath.get(id) ?? id);

  const topOf = (path: string): string => path.split("/")[0] || "(root)";
  const { defs, classOf } = buildGroupClasses(modules.map((m) => m.path));

  // Group modules by top-level segment.
  const groups = new Map<string, { id: string; name: string; path: string }[]>();
  for (const m of modules) {
    const top = topOf(m.path);
    const list = groups.get(top) ?? groups.set(top, []).get(top)!;
    list.push({ id: m.id, name: m.name || m.path || "(root)", path: m.path });
  }

  const lines = ["flowchart TB", ...defs];
  for (const [top, mods] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  subgraph ${safeId(top)}["${escapeLabel(top)}"]`);
    lines.push("  direction TB");
    for (const mod of mods) {
      lines.push(`    ${nodeId(mod.id)}["${escapeLabel(mod.name)}"]:::${classOf(mod.path)}`);
    }
    lines.push("  end");
  }

  // Cross-module edges (deduplicated), between kept source modules only.
  const seen = new Set<string>();
  for (const e of graph.edges) {
    if (e.kind !== "imports" || e.external) continue;
    const from = fileToModule.get(e.from);
    const to = fileToModule.get(e.to);
    if (!from || !to || from === to) continue;
    if (!moduleIds.has(from) || !moduleIds.has(to)) continue;
    const key = `${from} ${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`  ${nodeId(from)} --> ${nodeId(to)}`);
  }

  return lines.join("\n");
}
