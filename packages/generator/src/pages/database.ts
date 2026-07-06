import { erDiagram, fence } from "@repolens/mermaid";
import type { RepoGraph } from "@repolens/shared";
import { doc, h1, h2, ic, table } from "../md.js";
import type { GeneratedDoc } from "../types.js";

/** DATABASE.md — normalized data models + ER diagram. */
export function generateDatabase(graph: RepoGraph): GeneratedDoc {
  if (graph.data.length === 0) {
    return {
      path: "docs/DATABASE.md",
      title: "Database",
      content: doc(h1("Database"), "No database models were detected in this project."),
    };
  }

  const orm = graph.data[0]?.orm ?? "unknown";
  const sections: string[] = [
    h1("Database"),
    `Detected **${graph.data.length}** model(s) via ${ic(orm)}.`,
    h2("Entity relationship diagram"),
    fence(erDiagram(graph.data)),
    h2("Models"),
  ];

  for (const model of graph.data) {
    sections.push(`### ${model.name}${model.tableName ? ` ${ic(`(${model.tableName})`)}` : ""}\n`);
    const rows = model.fields.map((f) => [
      ic(f.name),
      f.type,
      [f.isPrimaryKey ? "PK" : "", f.isUnique ? "unique" : "", f.nullable ? "nullable" : ""]
        .filter(Boolean)
        .join(", ") || "—",
      f.default ?? "—",
    ]);
    if (rows.length) sections.push(table(["Field", "Type", "Constraints", "Default"], rows));
    if (model.relations.length) {
      sections.push(
        "Relations: " +
          model.relations.map((r) => `${ic(r.field ?? r.target)} → ${r.target} (${r.kind})`).join(", ") +
          "\n",
      );
    }
  }

  return { path: "docs/DATABASE.md", title: "Database", content: doc(...sections) };
}
