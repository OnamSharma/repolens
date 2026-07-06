import type { RepoGraph } from "@repolens/shared";
import { safeId } from "./util.js";

/**
 * Class diagram built from `class`/`interface` symbols and their `method`
 * symbols (named `Class.method`). Method visibility is inferred from the symbol
 * so the diagram reflects the real public surface.
 */
export function classDiagram(graph: RepoGraph, options: { maxClasses?: number } = {}): string {
  const maxClasses = options.maxClasses ?? 30;

  const classes = graph.symbols
    .filter((s) => s.kind === "class" || s.kind === "interface")
    .slice(0, maxClasses);
  if (classes.length === 0) return "classDiagram\n  %% No classes detected";

  const methodsByClass = new Map<string, string[]>();
  for (const s of graph.symbols) {
    if (s.kind !== "method") continue;
    const dot = s.name.indexOf(".");
    if (dot < 0) continue;
    const owner = s.name.slice(0, dot);
    const method = s.name.slice(dot + 1);
    const vis = s.visibility === "public" || s.visibility === "default-export" ? "+" : "-";
    (methodsByClass.get(owner) ?? methodsByClass.set(owner, []).get(owner)!).push(
      `${vis}${method}()`,
    );
  }

  const lines = ["classDiagram"];
  for (const cls of classes) {
    const id = safeId(cls.name);
    lines.push(`  class ${id} {`);
    if (cls.kind === "interface") lines.push("    <<interface>>");
    for (const method of methodsByClass.get(cls.name) ?? []) {
      lines.push(`    ${method}`);
    }
    lines.push("  }");
  }

  return lines.join("\n");
}
