import type { RepoGraph } from "@repolens/shared";
import { doc, h1, ic, table } from "../md.js";
import type { GeneratedDoc } from "../types.js";

/** ENVIRONMENT.md — every configuration variable the project reads. */
export function generateEnvironment(graph: RepoGraph): GeneratedDoc {
  const vars = [...graph.env].sort((a, b) => a.name.localeCompare(b.name));

  const body =
    vars.length === 0
      ? "No environment variables were detected in this project."
      : table(
          ["Variable", "Required", "Secret", "Default / Example", "Used in"],
          vars.map((v) => [
            ic(v.name),
            v.required ? "yes" : "no",
            v.secret ? "🔒 yes" : "no",
            v.default ?? v.example ?? "—",
            v.usedIn.length ? `${v.usedIn.length} file(s)` : "—",
          ]),
        );

  const secretCount = vars.filter((v) => v.secret).length;
  const content = doc(
    h1("Environment variables"),
    `Detected **${vars.length}** environment variable(s)${secretCount ? `, of which **${secretCount}** look sensitive` : ""}. Provide these via a ${ic(".env")} file or your platform's secret manager.`,
    body,
  );

  return { path: "docs/ENVIRONMENT.md", title: "Environment", content };
}
