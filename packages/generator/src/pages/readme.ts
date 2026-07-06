import type { RepoGraph } from "@repolens/shared";
import { badge, bullets, code, doc, h1, h2, ic, table } from "../md.js";
import type { GeneratedDoc } from "../types.js";

const INSTALL: Record<string, string> = {
  npm: "npm install",
  pnpm: "pnpm install",
  yarn: "yarn",
  bun: "bun install",
  pip: "pip install -r requirements.txt",
  poetry: "poetry install",
  uv: "uv sync",
};

/** One-sentence, fact-derived project description (no AI, still reads well). */
function tagline(graph: RepoGraph): string {
  const fw = graph.stack.frameworks.map((f) => f.name);
  const langs = graph.meta.languages;
  const langText = langs.length ? langs.join(" & ") : "code";
  if (fw.length > 0) {
    return `A ${fw.slice(0, 3).join(" + ")} project written in ${langText}.`;
  }
  return `A ${langText} project with ${graph.meta.counts.files} files across ${graph.meta.counts.modules} modules.`;
}

function overview(graph: RepoGraph): string {
  const s = graph.stack;
  const bits: string[] = [];
  if (s.frameworks.length) bits.push(`built with ${s.frameworks.map((f) => f.name).join(", ")}`);
  if (s.databases.length) bits.push(`backed by ${s.databases.map((d) => d.name).join(", ")}`);
  if (s.orms.length) bits.push(`using ${s.orms.map((o) => o.name).join(", ")} for data access`);
  const tail = bits.length ? ` It is ${bits.join(", ")}.` : "";
  return `${ic(graph.meta.name)} is ${tagline(graph).replace(/^A /, "a ")}${tail} The codebase spans **${graph.meta.counts.files} files** and roughly **${graph.meta.counts.loc.toLocaleString()} lines of code**.`;
}

function stackTable(graph: RepoGraph): string | undefined {
  const s = graph.stack;
  const rows: string[][] = [];
  const push = (label: string, items: { name: string }[]): void => {
    if (items.length) rows.push([label, items.map((i) => i.name).join(", ")]);
  };
  push("Frameworks", s.frameworks);
  push("Databases", s.databases);
  push("ORM", s.orms);
  push("Cloud / Services", s.cloud);
  push("CI", s.ci);
  push("Build", s.buildTools);
  if (s.packageManager !== "unknown") rows.push(["Package manager", s.packageManager]);
  if (rows.length === 0) return undefined;
  return `## Tech stack\n\n${table(["Area", "Technology"], rows)}`;
}

function quickStart(graph: RepoGraph): string {
  const install = INSTALL[graph.stack.packageManager] ?? "npm install";
  return `## Quick start\n\n${code(`# Install dependencies\n${install}`, "bash")}`;
}

const DIR_PURPOSE: Record<string, string> = {
  src: "Application source",
  apps: "Deployable applications",
  packages: "Shared packages / libraries",
  lib: "Library code",
  test: "Tests",
  tests: "Tests",
  docs: "Documentation",
  scripts: "Tooling & scripts",
  public: "Static assets",
  config: "Configuration",
};

/**
 * Aggregate files by top-level directory (monorepo-aware — a root that only
 * contains sub-packages still shows `apps/`, `packages/` etc.), preferring a
 * module's own inferred purpose when one exists for that directory.
 */
function structure(graph: RepoGraph): string {
  const purposeByPath = new Map(graph.modules.map((m) => [m.path, m.purpose] as const));
  const counts = new Map<string, number>();
  for (const f of graph.files) {
    if (f.role === "generated") continue;
    const top = f.path.includes("/") ? f.path.split("/")[0]! : "(root)";
    counts.set(top, (counts.get(top) ?? 0) + 1);
  }
  const rows = [...counts.entries()]
    .filter(([dir]) => dir !== "(root)")
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([dir, count]) => [
      ic(`${dir}/`),
      purposeByPath.get(dir) ?? DIR_PURPOSE[dir] ?? "—",
      String(count),
    ]);
  if (rows.length === 0) return "";
  return `## Project structure\n\n${table(["Directory", "Purpose", "Files"], rows)}`;
}

/**
 * Generates a README that reads like a senior engineer wrote it — entirely from
 * the deterministic graph. The AI layer (later) can rewrite the prose, but this
 * is accurate and useful with zero configuration and no API key.
 */
export function generateReadme(graph: RepoGraph): GeneratedDoc {
  const badges = [
    graph.meta.languages[0] ? badge("lang", graph.meta.languages[0]) : "",
    badge("files", String(graph.meta.counts.files)),
    badge("LOC", graph.meta.counts.loc.toLocaleString()),
    graph.stack.packageManager !== "unknown" ? badge("pm", graph.stack.packageManager) : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = doc(
    h1(graph.meta.name),
    `> ${tagline(graph)}`,
    badges,
    h2("Overview"),
    overview(graph),
    stackTable(graph),
    quickStart(graph),
    structure(graph),
    h2("Documentation"),
    bullets([
      "[Architecture](./docs/ARCHITECTURE.md) — modules, dependency & architecture diagrams",
      "[API](./docs/API.md) — detected endpoints",
      "[Environment](./docs/ENVIRONMENT.md) — configuration variables",
      "[Database](./docs/DATABASE.md) — data models & ER diagram",
      "[Security](./docs/SECURITY.md) — security & code-health report",
    ]),
    "---",
    `<sub>Generated by 🔎 RepoLens on ${graph.meta.scannedAt.slice(0, 10)}.</sub>`,
  );

  return { path: "README.md", title: graph.meta.name, content };
}
