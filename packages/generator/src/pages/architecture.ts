import { dependencyStats } from "@repolens/graph";
import { architectureDiagram, fence, moduleDependencyDiagram } from "@repolens/mermaid";
import type { RepoGraph } from "@repolens/shared";
import { doc, h1, h2, ic, table } from "../md.js";
import type { GeneratedDoc, GenerateOptions } from "../types.js";

/** ARCHITECTURE.md — module map, cohesion, and auto-generated diagrams. */
export function generateArchitecture(
  graph: RepoGraph,
  options: GenerateOptions = {},
): GeneratedDoc {
  const maxNodes = options.maxDiagramNodes ?? 40;

  const moduleRows = graph.modules
    .filter((m) => m.fileIds.length > 0)
    .sort((a, b) => b.fileIds.length - a.fileIds.length)
    .slice(0, 25)
    .map((m) => [
      ic(m.path || "(root)"),
      m.purpose ?? "—",
      String(m.fileIds.length),
      m.cohesion === undefined ? "—" : `${Math.round(m.cohesion * 100)}%`,
    ]);

  const stats = dependencyStats(graph.files, graph.edges);
  const hubs = [...stats.perFile]
    .sort((a, b) => b.fanIn - a.fanIn)
    .slice(0, 8)
    .filter((s) => s.fanIn > 0)
    .map((s) => [ic(s.fileId), String(s.fanIn), String(s.fanOut)]);

  const content = doc(
    h1("Architecture"),
    `This document is generated from the RepoLens knowledge graph: ${graph.meta.counts.files} files, ${graph.meta.counts.symbols} symbols and ${graph.meta.counts.edges} edges across ${graph.meta.counts.modules} modules.`,
    h2("System overview"),
    fence(architectureDiagram(graph)),
    h2("Module dependencies"),
    "Import relationships aggregated to module level (edge labels show import counts).",
    fence(moduleDependencyDiagram(graph, { maxNodes })),
    h2("Modules"),
    table(["Module", "Purpose", "Files", "Cohesion"], moduleRows),
    hubs.length > 0 ? h2("Most-depended-on files") : "",
    hubs.length > 0
      ? "Files with the highest fan-in — changing these has the widest blast radius.\n\n" +
          table(["File", "Fan-in", "Fan-out"], hubs)
      : "",
  );

  return { path: "docs/ARCHITECTURE.md", title: "Architecture", content };
}
