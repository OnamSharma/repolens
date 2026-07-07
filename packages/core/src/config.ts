import { readFile } from "node:fs/promises";
import { cpus } from "node:os";
import { join } from "node:path";

/** Directories always skipped during scanning (in addition to .gitignore). */
export const DEFAULT_IGNORES: readonly string[] = [
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  "coverage",
  ".repolens",
  ".venv",
  "venv",
  "__pycache__",
  ".mypy_cache",
  ".pytest_cache",
  "vendor",
];

export interface AnalyzeConfig {
  /** Absolute path to the repository root to analyze. */
  root: string;
  /** Extra ignore globs (gitignore syntax) layered on top of `.gitignore`. */
  ignore: string[];
  /** Whether to honour the repo's `.gitignore` files. */
  respectGitignore: boolean;
  /** Skip files larger than this many bytes (avoids giant generated blobs). */
  maxFileBytes: number;
  /** Max files parsed concurrently. Bounds memory on huge repos. */
  concurrency: number;
  /** Use the on-disk incremental cache (skip re-reading/parsing unchanged files). */
  cache: boolean;
}

export type AnalyzeOptions = Partial<Omit<AnalyzeConfig, "root">> & { root: string };

/** Merge user options with defaults into a complete {@link AnalyzeConfig}. */
export function resolveConfig(options: AnalyzeOptions): AnalyzeConfig {
  return {
    root: options.root,
    ignore: options.ignore ?? [],
    respectGitignore: options.respectGitignore ?? true,
    maxFileBytes: options.maxFileBytes ?? 1_500_000,
    concurrency: options.concurrency ?? Math.max(4, cpus().length || 4),
    cache: options.cache ?? false,
  };
}

/** AI-provider preferences read from a project config file (used by the CLI). */
export interface AiConfig {
  provider?: "ollama" | "openai" | "anthropic" | "gemini" | "openrouter";
  model?: string;
  baseUrl?: string;
}

/**
 * The optional `repolens.config.json` file. Everything is optional; CLI flags
 * always override file values, which override built-in defaults.
 */
export interface RepoLensFileConfig {
  ignore?: string[];
  respectGitignore?: boolean;
  maxFileBytes?: number;
  concurrency?: number;
  cache?: boolean;
  /** Default output directory for `docgen build`. */
  output?: string;
  ai?: AiConfig;
}

/** Config filenames searched in the repo root, in priority order. */
export const CONFIG_FILENAMES = ["repolens.config.json", ".repolensrc.json", ".repolensrc"] as const;

/** Load and parse a project config file if present. Never throws. */
export async function loadProjectConfig(root: string): Promise<RepoLensFileConfig> {
  for (const name of CONFIG_FILENAMES) {
    try {
      const raw = await readFile(join(root, name), "utf8");
      return JSON.parse(raw) as RepoLensFileConfig;
    } catch {
      // Missing or invalid — try the next candidate.
    }
  }
  return {};
}

/** The analysis-relevant subset of a file config, for merging into options. */
export function analysisOptionsFromFile(config: RepoLensFileConfig): Partial<AnalyzeConfig> {
  const out: Partial<AnalyzeConfig> = {};
  if (config.ignore !== undefined) out.ignore = config.ignore;
  if (config.respectGitignore !== undefined) out.respectGitignore = config.respectGitignore;
  if (config.maxFileBytes !== undefined) out.maxFileBytes = config.maxFileBytes;
  if (config.concurrency !== undefined) out.concurrency = config.concurrency;
  if (config.cache !== undefined) out.cache = config.cache;
  return out;
}
