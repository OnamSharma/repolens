import { summarizeFindings } from "@repolens/analyzer";
import type { Finding, RepoGraph, Severity } from "@repolens/shared";
import { doc, h1, h2, ic, table } from "../md.js";
import type { GeneratedDoc } from "../types.js";

const SEV_EMOJI: Record<Severity, string> = {
  critical: "🔴",
  high: "🟠",
  medium: "🟡",
  low: "🔵",
  info: "⚪",
};

function findingLocation(f: Finding): string {
  if (!f.path) return "—";
  return f.span ? `${f.path}:${f.span.start.line + 1}` : f.path;
}

/** SECURITY.md — grouped, ranked findings from the deterministic analyzers. */
export function generateSecurity(graph: RepoGraph): GeneratedDoc {
  const summary = summarizeFindings(graph);

  if (summary.total === 0) {
    return {
      path: "docs/SECURITY.md",
      title: "Security",
      content: doc(
        h1("Security & code health"),
        "✅ No issues were detected by the deterministic analyzers (secrets, injection, XSS, dead code, dependencies).",
      ),
    };
  }

  const overview = table(
    ["Severity", "Count"],
    (["critical", "high", "medium", "low", "info"] as Severity[])
      .filter((s) => summary.bySeverity[s] > 0)
      .map((s) => [`${SEV_EMOJI[s]} ${s}`, String(summary.bySeverity[s])]),
  );

  const rows = summary.ranked.map((f) => [
    `${SEV_EMOJI[f.severity]} ${f.severity}`,
    f.title,
    ic(findingLocation(f)),
    f.recommendation ?? "—",
  ]);

  const content = doc(
    h1("Security & code health"),
    `RepoLens found **${summary.total}** issue(s). These are deterministic, reproducible findings — the value is redacted for any detected secret.`,
    h2("Summary"),
    overview,
    h2("Findings"),
    table(["Severity", "Issue", "Location", "Recommendation"], rows),
  );

  return { path: "docs/SECURITY.md", title: "Security", content };
}
