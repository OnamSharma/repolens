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
import type {
  AnalyzerSet,
  FileAnalyzer,
  FileContribution,
  ProjectAnalyzer,
} from "./analyzer-types.js";
import { cacheSignature, loadCache, saveCache, type CacheEntry } from "./cache.js";
import {
  analysisOptionsFromFile,
  loadProjectConfig,
  resolveConfig,
  type AnalyzeOptions,
} from "./config.js";
import { applyFileContribution, applyProjectContribution } from "./contributions.js";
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
  /** How many files were served from the incremental cache (unchanged). */
  cacheHits: number;
}

export interface AnalyzeHooks {
  /** Called after each file is processed; useful for CLI progress bars. */
  onProgress?: (done: number, total: number, path: string) => void;
  registry?: ParserRegistry;
  /** Deterministic analyzers to run (injected by the CLI/API). */
  analyzers?: AnalyzerSet;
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
  // Layer config: built-in defaults < repolens.config.json < explicit options.
  const fileConfig = await loadProjectConfig(options.root);
  const defined = Object.fromEntries(
    Object.entries(options).filter(([, v]) => v !== undefined),
  ) as AnalyzeOptions;
  const config = resolveConfig({ ...analysisOptionsFromFile(fileConfig), ...defined });
  const registry = hooks.registry ?? createDefaultRegistry();
  const fileAnalyzers = hooks.analyzers?.file ?? [];
  const projectAnalyzers = hooks.analyzers?.project ?? [];

  const scanned = await scanRepo(config);

  const files: FileNode[] = [];
  const symbols: SymbolNode[] = [];
  const imports: RawImport[] = [];
  const fileContributions: FileContribution[] = [];
  const diagnostics: Diagnostic[] = [];
  let processed = 0;
  let cacheHits = 0;

  // Incremental cache: reuse parse + analysis for files whose size & mtime are
  // unchanged since the last run, skipping both disk read and TS parsing.
  const signature = cacheSignature(fileAnalyzers.map((a) => a.id));
  const oldCache = config.cache ? await loadCache(config.root, signature) : new Map();
  const newCache = new Map<string, CacheEntry>();

  await mapLimit(scanned, config.concurrency, async (sf) => {
    const cached = config.cache ? oldCache.get(sf.relPath) : undefined;
    if (cached && cached.mtimeMs === sf.mtimeMs && cached.size === sf.bytes) {
      files.push(cached.file);
      symbols.push(...cached.symbols);
      imports.push(...cached.imports);
      fileContributions.push(...cached.contributions);
      newCache.set(sf.relPath, cached);
      cacheHits++;
    } else {
      const outcome = await processFile(sf, registry, fileAnalyzers);
      files.push(outcome.file);
      const fileSymbols = outcome.parsed?.symbols ?? [];
      const fileImports = outcome.parsed?.imports ?? [];
      const contributions = outcome.contributions ?? [];
      symbols.push(...fileSymbols);
      imports.push(...fileImports);
      fileContributions.push(...contributions);
      if (outcome.diagnostic) diagnostics.push(outcome.diagnostic);
      if (config.cache) {
        newCache.set(sf.relPath, {
          mtimeMs: sf.mtimeMs,
          size: sf.bytes,
          file: outcome.file,
          symbols: fileSymbols,
          imports: fileImports,
          contributions,
        });
      }
    }
    processed++;
    hooks.onProgress?.(processed, scanned.length, sf.relPath);
  });

  if (config.cache) await saveCache(config.root, signature, newCache);

  const { edges, modules } = buildGraph({ files, imports });

  const name = await detectProjectName(config.root);
  const graph = assemble(name, config.root, files, symbols, edges, modules);

  // Fold in deterministic analyzer output, then validate once at the end.
  for (const c of fileContributions) applyFileContribution(graph, c);
  await runProjectAnalyzers(graph, config.root, projectAnalyzers, diagnostics);

  return { graph: parseRepoGraph(graph), diagnostics, durationMs: Date.now() - started, cacheHits };
}

/** Run whole-project analyzers with a small cached repo-relative file reader. */
async function runProjectAnalyzers(
  graph: RepoGraph,
  root: string,
  analyzers: readonly ProjectAnalyzer[],
  diagnostics: Diagnostic[],
): Promise<void> {
  if (analyzers.length === 0) return;
  const cache = new Map<string, string | undefined>();
  const readRel = async (relPath: string): Promise<string | undefined> => {
    if (cache.has(relPath)) return cache.get(relPath);
    let value: string | undefined;
    try {
      value = await readFile(join(root, relPath), "utf8");
    } catch {
      value = undefined;
    }
    cache.set(relPath, value);
    return value;
  };

  for (const analyzer of analyzers) {
    try {
      const contribution = await analyzer.analyzeProject({ root, graph, readFile: readRel });
      applyProjectContribution(graph, contribution);
    } catch (err) {
      diagnostics.push({
        path: `<analyzer:${analyzer.id}>`,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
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
  contributions?: FileContribution[];
  diagnostic?: Diagnostic;
}

async function processFile(
  sf: ScannedFile,
  registry: ParserRegistry,
  fileAnalyzers: readonly FileAnalyzer[],
): Promise<FileOutcome> {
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
  const outcome: FileOutcome = { file };

  if (role === "source" && isParsable(language) && registry.supports(language)) {
    try {
      outcome.parsed = registry.parse({ fileId: id, path: sf.relPath, language, content });
    } catch (err) {
      outcome.diagnostic = {
        path: sf.relPath,
        message: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Per-file deterministic analyzers (secrets, env usage, API routes…).
  const contributions: FileContribution[] = [];
  for (const analyzer of fileAnalyzers) {
    if (!analyzer.supports(file)) continue;
    try {
      contributions.push(analyzer.analyzeFile({ file, content }));
    } catch {
      // An analyzer failing on one file must never abort the run.
    }
  }
  if (contributions.length > 0) outcome.contributions = contributions;

  return outcome;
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

  // Not validated here — the engine folds in analyzer output and validates the
  // final graph once, so plugins can only ever emit a well-formed RepoGraph.
  return graph;
}
