/** Small, dependency-free Markdown builders used across the doc pages. */

export function h1(text: string): string {
  return `# ${text}\n`;
}
export function h2(text: string): string {
  return `## ${text}\n`;
}
export function h3(text: string): string {
  return `### ${text}\n`;
}

/** A GitHub-style shields.io badge. */
export function badge(label: string, message: string, color = "7c93ff"): string {
  const enc = (s: string): string => encodeURIComponent(s.replace(/-/g, "--").replace(/_/g, "__"));
  return `![${label}](https://img.shields.io/badge/${enc(label)}-${enc(message)}-${color})`;
}

/** Render a Markdown table. Cells are escaped for pipe characters. */
export function table(headers: string[], rows: string[][]): string {
  const esc = (s: string): string => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.map(esc).join(" | ")} |`).join("\n");
  return `${head}\n${sep}\n${body}\n`;
}

export function bullets(items: string[]): string {
  return items.map((i) => `- ${i}`).join("\n") + "\n";
}

export function code(content: string, lang = ""): string {
  return "```" + lang + "\n" + content + "\n```\n";
}

/** Inline code span. */
export function ic(text: string): string {
  return "`" + text + "`";
}

/**
 * Join sections into a document with a blank line between each block (proper
 * Markdown spacing), normalising away any incidental trailing whitespace.
 */
export function doc(...sections: (string | undefined | false)[]): string {
  return (
    sections
      .filter((s): s is string => Boolean(s))
      .map((s) => s.replace(/\s+$/, ""))
      .join("\n\n") + "\n"
  );
}
