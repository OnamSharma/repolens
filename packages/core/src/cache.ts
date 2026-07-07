import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { SCHEMA_VERSION, type FileNode, type SymbolNode } from "@repolens/shared";
import type { RawImport } from "@repolens/parser";
import type { FileContribution } from "./analyzer-types.js";

/**
 * One cached file result. Keyed by path; validated on reuse against the file's
 * `mtimeMs` + `size` so an unchanged file skips both disk read and parsing.
 */
export interface CacheEntry {
  mtimeMs: number;
  size: number;
  file: FileNode;
  symbols: SymbolNode[];
  imports: RawImport[];
  contributions: FileContribution[];
}

export interface CacheFile {
  /** Invalidation key: schema version + the set of file analyzers used. */
  signature: string;
  entries: Record<string, CacheEntry>;
}

const CACHE_PATH = join(".repolens", "cache.json");

/** The default on-disk cache location for a repository root. */
export function cachePathFor(root: string): string {
  return join(root, CACHE_PATH);
}

/** A signature that must change whenever cached results could become stale. */
export function cacheSignature(fileAnalyzerIds: readonly string[]): string {
  return `v${SCHEMA_VERSION}|${[...fileAnalyzerIds].sort().join(",")}`;
}

/** Load and validate a cache; returns undefined if missing or incompatible. */
export async function loadCache(
  root: string,
  signature: string,
): Promise<Map<string, CacheEntry>> {
  try {
    const raw = await readFile(cachePathFor(root), "utf8");
    const parsed = JSON.parse(raw) as CacheFile;
    if (parsed.signature !== signature) return new Map();
    return new Map(Object.entries(parsed.entries));
  } catch {
    return new Map();
  }
}

/** Persist the cache for the next run. Failures are non-fatal. */
export async function saveCache(
  root: string,
  signature: string,
  entries: Map<string, CacheEntry>,
): Promise<void> {
  const path = cachePathFor(root);
  const data: CacheFile = { signature, entries: Object.fromEntries(entries) };
  try {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data), "utf8");
  } catch {
    // A read-only FS just means no caching — never fail the run for it.
  }
}
