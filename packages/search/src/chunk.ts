import type { RepoGraph } from "@repolens/shared";

export type ChunkKind = "symbol" | "module" | "api" | "env" | "finding";

/** A retrievable unit of knowledge about the repository. */
export interface Chunk {
  id: string;
  kind: ChunkKind;
  title: string;
  /** Natural-language text embedded and searched over. */
  text: string;
  /** Where this knowledge points, for citations. */
  ref: { path?: string; symbolId?: string; line?: number };
}

/**
 * Flatten a RepoGraph into retrievable chunks. We embed *semantic descriptions*
 * (name + signature + docstring + location) rather than raw source, so retrieval
 * matches intent and every hit is citable back to a file/symbol.
 */
export function repoGraphToChunks(graph: RepoGraph): Chunk[] {
  const chunks: Chunk[] = [];
  const fileById = new Map(graph.files.map((f) => [f.id, f] as const));

  for (const s of graph.symbols) {
    const file = fileById.get(s.fileId);
    const where = file ? ` (defined in ${file.path})` : "";
    const sig = s.signature ? `\nSignature: ${s.signature}` : "";
    const doc = s.docstring ? `\n${s.docstring}` : "";
    chunks.push({
      id: `sym:${s.id}`,
      kind: "symbol",
      title: s.name,
      text: `${s.kind} ${s.name}${where}${sig}${doc}`,
      ref: { path: file?.path, symbolId: s.id, line: s.span.start.line },
    });
  }

  for (const m of graph.modules) {
    if (!m.path) continue;
    chunks.push({
      id: `mod:${m.id}`,
      kind: "module",
      title: m.path,
      text: `Module ${m.path}${m.purpose ? `: ${m.purpose}` : ""}. Contains ${m.fileIds.length} file(s).`,
      ref: { path: m.path },
    });
  }

  for (const api of graph.apis) {
    chunks.push({
      id: `api:${api.id}`,
      kind: "api",
      title: `${api.method} ${api.path}`,
      text: `${api.style} API endpoint ${api.method} ${api.path}${api.auth ? ` (auth: ${api.auth})` : ""}.`,
      ref: {},
    });
  }

  for (const e of graph.env) {
    chunks.push({
      id: `env:${e.name}`,
      kind: "env",
      title: e.name,
      text: `Environment variable ${e.name}${e.secret ? " (sensitive)" : ""}${e.required ? ", required" : ", optional"}. Used in ${e.usedIn.length} file(s).`,
      ref: { path: e.usedIn[0] },
    });
  }

  for (const f of graph.findings) {
    chunks.push({
      id: `find:${f.id}`,
      kind: "finding",
      title: f.title,
      text: `${f.severity} ${f.kind}: ${f.title}. ${f.description}${f.path ? ` (${f.path})` : ""}`,
      ref: { path: f.path, line: f.span?.start.line },
    });
  }

  return chunks;
}
