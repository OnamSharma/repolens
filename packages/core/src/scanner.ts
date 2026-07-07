import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { toPosix } from "@repolens/shared";
import ignore, { type Ignore } from "ignore";
import type { AnalyzeConfig } from "./config.js";
import { DEFAULT_IGNORES } from "./config.js";

/** A file discovered on disk, before its contents are read/parsed. */
export interface ScannedFile {
  absPath: string;
  /** Repo-root-relative POSIX path. */
  relPath: string;
  bytes: number;
  /** Last-modified time (ms); used with `bytes` as the incremental cache key. */
  mtimeMs: number;
}

/**
 * Recursively walk the repository, honouring default ignores and (optionally)
 * `.gitignore`. Directories are pruned early so we never descend into
 * `node_modules` — this is what keeps 10k-file repos tractable. Only paths and
 * sizes are collected here; contents are read lazily during analysis to bound
 * peak memory.
 */
export async function scanRepo(config: AnalyzeConfig): Promise<ScannedFile[]> {
  const ig = ignore().add(DEFAULT_IGNORES).add(config.ignore);
  if (config.respectGitignore) {
    await loadGitignore(config.root, ig);
  }

  const results: ScannedFile[] = [];
  await walk(config.root, config.root, ig, config, results);
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

async function loadGitignore(root: string, ig: Ignore): Promise<void> {
  try {
    const content = await readFile(join(root, ".gitignore"), "utf8");
    ig.add(content);
  } catch {
    // No .gitignore — fine.
  }
}

async function walk(
  root: string,
  dir: string,
  ig: Ignore,
  config: AnalyzeConfig,
  out: ScannedFile[],
): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return; // unreadable directory — skip rather than crash
  }

  for (const entry of entries) {
    const abs = join(dir, entry.name);
    const rel = toPosix(relative(root, abs));
    if (!rel) continue;
    // `ignore` expects a trailing slash to match directory rules.
    const testPath = entry.isDirectory() ? `${rel}/` : rel;
    if (ig.ignores(testPath)) continue;

    if (entry.isDirectory()) {
      await walk(root, abs, ig, config, out);
    } else if (entry.isFile()) {
      try {
        const info = await stat(abs);
        if (info.size > config.maxFileBytes) continue;
        out.push({ absPath: abs, relPath: rel, bytes: info.size, mtimeMs: info.mtimeMs });
      } catch {
        // vanished/locked file — skip
      }
    }
  }
}
