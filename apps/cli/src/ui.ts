import chalk from "chalk";
import type { RepoSummary } from "@repolens/core";
import type { FindingsSummary } from "@repolens/analyzer";
import type { Finding, RepoGraph, Severity } from "@repolens/shared";

const ACCENT = chalk.hex("#7c93ff");
const DIM = chalk.dim;

/** The RepoLens wordmark shown at the top of a run. */
export function banner(): string {
  return `${ACCENT.bold("◆ RepoLens")} ${DIM("· codebase intelligence")}`;
}

export function heading(text: string): string {
  return chalk.bold(`\n${text}`);
}

/** A compact horizontal bar for a labelled value, scaled to `max`. */
function bar(label: string, value: number, max: number, width = 24): string {
  const filled = max > 0 ? Math.round((value / max) * width) : 0;
  const line = ACCENT("█".repeat(filled)) + DIM("░".repeat(Math.max(0, width - filled)));
  return `  ${label.padEnd(12)} ${line} ${chalk.white(String(value))}`;
}

function distribution(title: string, record: Record<string, number>): string {
  const entries = Object.entries(record).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return "";
  const max = Math.max(...entries.map(([, v]) => v));
  const lines = entries.map(([k, v]) => bar(k, v, max));
  return `${heading(title)}\n${lines.join("\n")}`;
}

/** Render a full, human-friendly summary of a scanned repository. */
export function renderSummary(summary: RepoSummary): string {
  const { counts } = summary;
  const out: string[] = [];

  out.push(heading(`📦 ${chalk.bold(summary.name)}`));
  out.push(
    `  ${DIM("languages")}  ${summary.languages.map((l) => ACCENT(l)).join(", ") || DIM("none")}`,
  );
  out.push(
    `  ${DIM("totals")}     ${chalk.white(counts.files)} files · ${chalk.white(
      counts.symbols,
    )} symbols · ${chalk.white(counts.edges)} edges · ${chalk.white(
      counts.modules,
    )} modules · ${chalk.white(counts.loc.toLocaleString())} LOC`,
  );

  out.push(distribution("Files by role", summary.filesByRole));
  out.push(distribution("Symbols by kind", summary.symbolsByKind));

  if (summary.topExternalDependencies.length > 0) {
    out.push(heading("Top dependencies"));
    for (const dep of summary.topExternalDependencies) {
      out.push(`  ${ACCENT("•")} ${dep.name} ${DIM(`(${dep.count} files)`)}`);
    }
  }

  out.push(heading("Health"));
  if (summary.circularDependencies.length === 0) {
    out.push(`  ${chalk.green("✔")} No circular dependencies`);
  } else {
    out.push(
      `  ${chalk.yellow("⚠")} ${summary.circularDependencies.length} circular dependency chain(s):`,
    );
    for (const cycle of summary.circularDependencies.slice(0, 5)) {
      out.push(`      ${DIM(cycle.join(" → "))}`);
    }
  }
  if (summary.unusedFiles.length === 0) {
    out.push(`  ${chalk.green("✔")} No obviously unused source files`);
  } else {
    out.push(`  ${chalk.yellow("⚠")} ${summary.unusedFiles.length} possibly unused file(s):`);
    for (const f of summary.unusedFiles.slice(0, 10)) {
      out.push(`      ${DIM(f)}`);
    }
  }

  return out.filter(Boolean).join("\n");
}

/** Render the detected technology stack as grouped chips. */
export function renderStack(stack: RepoGraph["stack"]): string {
  const groups: Array<[string, { name: string }[]]> = [
    ["frameworks", stack.frameworks],
    ["databases", stack.databases],
    ["orms", stack.orms],
    ["cloud", stack.cloud],
    ["ci", stack.ci],
    ["build", stack.buildTools],
  ];
  const lines = groups
    .filter(([, v]) => v.length > 0)
    .map(([label, v]) => `  ${DIM(label.padEnd(11))} ${v.map((t) => chip(t.name)).join(" ")}`);

  const extras: string[] = [];
  if (stack.packageManager !== "unknown") extras.push(chip(stack.packageManager));
  if (stack.hasDocker) extras.push(chip("Docker"));
  if (stack.isMonorepo) extras.push(chip("monorepo"));
  if (extras.length) lines.push(`  ${DIM("tooling".padEnd(11))} ${extras.join(" ")}`);

  if (lines.length === 0) return "";
  return `${heading("Stack")}\n${lines.join("\n")}`;
}

function chip(text: string): string {
  return chalk.bgHex("#1f2440").hex("#c9d3ff")(` ${text} `);
}

const SEV_COLOR: Record<Severity, (s: string) => string> = {
  critical: chalk.bgRed.white,
  high: chalk.red,
  medium: chalk.yellow,
  low: chalk.blue,
  info: chalk.gray,
};

/** One-line severity badge + counts for the scan overview. */
export function renderFindingsOverview(summary: FindingsSummary): string {
  if (summary.total === 0) {
    return `${heading("Findings")}\n  ${chalk.green("✔")} No issues detected`;
  }
  const parts = (["critical", "high", "medium", "low"] as Severity[])
    .filter((s) => summary.bySeverity[s] > 0)
    .map((s) => SEV_COLOR[s](` ${s} ${summary.bySeverity[s]} `));
  return `${heading("Findings")}\n  ${parts.join(" ")}`;
}

/** Full, grouped findings report (for the `security`/`report` command). */
export function renderFindingsReport(findings: Finding[]): string {
  if (findings.length === 0) return `\n  ${chalk.green("✔")} No issues detected`;
  const out: string[] = [];
  for (const f of findings) {
    const badge = SEV_COLOR[f.severity](` ${f.severity.toUpperCase()} `);
    const loc = f.path ? DIM(` ${f.path}${f.span ? `:${f.span.start.line + 1}` : ""}`) : "";
    out.push(`\n${badge} ${chalk.bold(f.title)}${loc}`);
    out.push(`  ${f.description}`);
    if (f.recommendation) out.push(`  ${ACCENT("→")} ${DIM(f.recommendation)}`);
  }
  return out.join("\n");
}

/** Render an AI/offline answer with cited sources. */
export function renderAnswer(
  answer: string,
  sources: Array<{ title: string; kind: string; ref: { path?: string; line?: number } }>,
  usedModel: boolean,
): string {
  const out: string[] = [heading(usedModel ? "Answer" : "Answer (offline — top matches)")];
  out.push(`\n${answer}\n`);
  if (sources.length > 0) {
    out.push(heading("Sources"));
    for (const s of sources.slice(0, 8)) {
      const loc = s.ref.path
        ? DIM(`${s.ref.path}${s.ref.line !== undefined ? `:${s.ref.line + 1}` : ""}`)
        : DIM(s.kind);
      out.push(`  ${ACCENT("›")} ${s.title} ${loc}`);
    }
  }
  return out.join("\n");
}

/** Render ranked search results. */
export function renderSearchResults(
  results: Array<{
    score: number;
    chunk: { title: string; kind: string; ref: { path?: string; line?: number } };
  }>,
): string {
  if (results.length === 0) return `  ${DIM("No matches.")}`;
  const out: string[] = [];
  for (const r of results) {
    const loc = r.chunk.ref.path
      ? DIM(` ${r.chunk.ref.path}${r.chunk.ref.line !== undefined ? `:${r.chunk.ref.line + 1}` : ""}`)
      : "";
    const pct = chalk.hex("#7c93ff")(`${Math.round(r.score * 100)}%`);
    out.push(`  ${pct}  ${chalk.bold(r.chunk.title)} ${DIM(`(${r.chunk.kind})`)}${loc}`);
  }
  return out.join("\n");
}

export const ui = {
  banner,
  heading,
  renderSummary,
  renderStack,
  renderFindingsOverview,
  renderFindingsReport,
  renderAnswer,
  renderSearchResults,
  accent: ACCENT,
  dim: DIM,
};
