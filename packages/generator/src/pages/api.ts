import type { ApiEndpoint, RepoGraph } from "@repolens/shared";
import { doc, h1, h2, ic, table } from "../md.js";
import type { GeneratedDoc } from "../types.js";

function groupByStyle(apis: readonly ApiEndpoint[]): Map<string, ApiEndpoint[]> {
  const groups = new Map<string, ApiEndpoint[]>();
  for (const api of apis) {
    (groups.get(api.style) ?? groups.set(api.style, []).get(api.style)!).push(api);
  }
  return groups;
}

/** API.md — detected endpoints, grouped by style, normalized to one shape. */
export function generateApi(graph: RepoGraph): GeneratedDoc {
  if (graph.apis.length === 0) {
    return {
      path: "docs/API.md",
      title: "API",
      content: doc(h1("API"), "No HTTP API endpoints were detected in this project."),
    };
  }

  const sections: string[] = [
    h1("API"),
    `Detected **${graph.apis.length}** endpoint(s) across ${groupByStyle(graph.apis).size} framework(s).`,
  ];

  for (const [style, endpoints] of groupByStyle(graph.apis)) {
    const rows = endpoints
      .sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method))
      .map((e) => [
        `\`${e.method}\``,
        ic(e.path),
        e.params.length ? e.params.map((p) => p.name).join(", ") : "—",
        e.auth ?? "—",
      ]);
    sections.push(h2(`${style.toUpperCase()} endpoints`));
    sections.push(table(["Method", "Path", "Params", "Auth"], rows));
  }

  return { path: "docs/API.md", title: "API", content: doc(...sections) };
}
