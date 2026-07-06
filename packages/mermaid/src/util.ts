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
