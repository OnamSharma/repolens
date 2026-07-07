/** Turn any string into a Mermaid-safe node id (alphanumeric + underscore). */
export function safeId(input: string): string {
  const cleaned = input.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return /^[A-Za-z]/.test(cleaned) ? cleaned : `n_${cleaned}`;
}

/** Escape a label for use inside a Mermaid `["…"]` node. */
export function escapeLabel(input: string): string {
  return input.replace(/"/g, "&quot;").replace(/[\n\r]+/g, " ");
}

/** Wrap raw Mermaid source in a fenced code block for embedding in Markdown. */
export function fence(code: string): string {
  return "```mermaid\n" + code.trim() + "\n```";
}

/**
 * Categorical hues for colouring nodes by top-level group. Same validated
 * dark-surface palette the web graph uses (CVD ΔE 23.7); assigned to groups in
 * fixed order by frequency, extras fold into a neutral "other".
 */
const GROUP_HUES = ["#3987e5", "#199e70", "#c98500", "#9085e9", "#e66767", "#d55181", "#d95926"];
const OTHER_HUE = "#8a92a6";

/** The top-level directory segment of a path. */
export function topLevel(path: string): string {
  return path.split("/")[0] || "(root)";
}

/**
 * Build Mermaid `classDef` lines and a per-path class resolver, colouring nodes
 * by their top-level group. Works in GitHub and any Mermaid renderer.
 */
export function buildGroupClasses(paths: string[]): {
  defs: string[];
  classOf: (path: string) => string;
} {
  const count = new Map<string, number>();
  for (const p of paths) count.set(topLevel(p), (count.get(topLevel(p)) ?? 0) + 1);
  const ordered = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);

  const classByGroup = new Map<string, string>();
  const defs: string[] = [];
  ordered.forEach((group, i) => {
    if (i < GROUP_HUES.length) {
      const cls = `g${i}`;
      classByGroup.set(group, cls);
      defs.push(`  classDef ${cls} fill:#161a24,stroke:${GROUP_HUES[i]},stroke-width:1px,color:#e6e9f0;`);
    } else {
      classByGroup.set(group, "gother");
    }
  });
  if (ordered.length > GROUP_HUES.length) {
    defs.push(`  classDef gother fill:#161a24,stroke:${OTHER_HUE},stroke-width:1px,color:#e6e9f0;`);
  }
  return { defs, classOf: (p) => classByGroup.get(topLevel(p)) ?? "gother" };
}
