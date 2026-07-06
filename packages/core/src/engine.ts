import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  contentHash,
  emptyRepoGraph,
  fileId,
  parseRepoGraph,
  SCHEMA_VERSION,
  type Edge,
  type FileNode,
  type Language,
  type ModuleNode,
  type RepoGraph,
  type SymbolNode,
} from "@repolens/shared";
import { buildGraph } from "@repolens/graph";
import {
  createDefaultRegistry,
  detectLanguage,
  detectRole,
  isParsable,
  type ParserRegistry,
  type RawImport,
} from "@repolens/parser";
import { resolveConfig, type AnalyzeOptions } from "./config.js";
import { mapLimit } from "./pool.js";
import { scanRepo, type ScannedFile } from "./scanner.js";

/** A non-fatal problem encountered while analysing a single file. */
export interface Diagnostic {
  path: string;
  message: string;
}

export interface AnalyzeResult {
  graph: RepoGraph;
  diagnostics: Diagnostic[];
  durationMs: number;
}

export interface AnalyzeHooks {
  /** Called after each file is processed; useful for CLI progress bars. */
  onProgress?: (done: number, total: number, path: string) => void;
  registry?: ParserRegistry;
}

/**
 * The RepoLens engine. Runs the deterministic pipeline
 * `scan → read → parse → build graph` and returns a validated {@link RepoGraph}.
 *
 * No AI, no network — this stage is 100% reproducible, which is what lets the
 * whole tool work offline and lets us unit-test outputs precisely.
 */
export async function analyze(
  options: AnalyzeOptions,
  hooks: AnalyzeHooks = {},
): Promise<AnalyzeResult> {
  const started = Date.now();
  const config = resolveConfig(options);
  const registry = hooks.registry ?? createDefaultRegistry();

  const scanned = await scanRepo(config);

  const files: FileNode[] = [];
  const symbols: SymbolNode[] = [];
  const imports: RawImport[] = [];
  const diagnostics: Diagnostic[] = [];
  let processed = 0;

  await mapLimit(scanned, config.concurrency, async (sf) => {
    const outcome = await processFile(sf, registry);
    files.push(outcome.file);
    if (outcome.parsed) {
      symbols.push(...outcome.parsed.symbols);
      imports.push(...outcome.parsed.imports);
    }
    if (outcome.diagnostic) diagnostics.push(outcome.diagnostic);
    processed++;
    hooks.onProgress?.(processed, scanned.length, sf.relPath);
  });

  const { edges, modules } = buildGraph({ files, imports });

  const name = await detectProjectName(config.root);
  const graph = assemble(name, config.root, files, symbols, edges, modules);
  return { graph, diagnostics, durationMs: Date.now() - started };
}

/** Prefer the declared package/project name; fall back to the directory name. */
async function detectProjectName(root: string): Promise<string> {
  try {
    const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as {
      name?: string;
    };
    if (typeof pkg.name === "string" && pkg.name.trim()) return pkg.name.trim();
  } catch {
    // no package.json / unreadable — fall through
  }
  return basename(root) || "project";
}

interface FileOutcome {
  file: FileNode;
  parsed?: { symbols: SymbolNode[]; imports: RawImport[] };
  diagnostic?: Diagnostic;
}

async function processFile(sf: ScannedFile, registry: ParserRegistry): Promise<FileOutcome> {
  const language = detectLanguage(sf.relPath);
  const role = detectRole(sf.relPath, language);
  const id = fileId(sf.relPath);

  // Assets/binaries: record structurally but never read their bytes.
  if (role === "asset") {
    return { file: baseFile(id, sf, language, role, 0, "") };
  }

  let content: string;
  try {
    content = await readFile(sf.absPath, "utf8");
  } catch (err) {
    const file = baseFile(id, sf, language, role, 0, "");
    return { file, diagnostic: { path: sf.relPath, message: `read failed: ${String(err)}` } };
  }

  const file = baseFile(id, sf, language, role, countLoc(content), content);

  if (role === "source" && isParsable(language) && registry.supports(language)) {
    try {
      const parsed = registry.parse({ fileId: id, path: sf.relPath, language, content });
      return { file, parsed };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { file, diagnostic: { path: sf.relPath, message } };
    }
  }
  return { file };
}

function baseFile(
  id: FileNode["id"],
  sf: ScannedFile,
  language: Language,
  role: FileNode["role"],
  loc: number,
  content: string,
): FileNode {
  return {
    id,
    path: sf.relPath,
    language,
    role,
    loc,
    bytes: sf.bytes,
    hash: content ? contentHash(content) : "",
  };
}

/** Count non-blank lines. A pragmatic LOC proxy; refined per-language later. */
function countLoc(content: string): number {
  let count = 0;
  for (const line of content.split("\n")) {
    if (line.trim().length > 0) count++;
  }
  return count;
}

function assemble(
  name: string,
  root: string,
  files: FileNode[],
  symbols: SymbolNode[],
  edges: Edge[],
  modules: ModuleNode[],
): RepoGraph {
  const graph = emptyRepoGraph(root, name);

  files.sort((a, b) => a.path.localeCompare(b.path));
  symbols.sort((a, b) => a.fileId.localeCompare(b.fileId) || a.name.localeCompare(b.name));

  graph.files = files;
  graph.symbols = symbols;
  graph.edges = edges;
  graph.modules = modules;

  const languages = [...new Set(files.map((f) => f.language))].filter(
    (l) => l !== "unknown",
  );
  graph.meta.languages = languages;
  graph.meta.schemaVersion = SCHEMA_VERSION;
  graph.meta.counts = {
    files: files.length,
    symbols: symbols.length,
    edges: edges.length,
    modules: modules.length,
    loc: files.reduce((sum, f) => sum + f.loc, 0),
  };
  graph.stack.languages = languages;

  // Validate to guarantee a well-formed graph leaves the engine.
  return parseRepoGraph(graph);
}
