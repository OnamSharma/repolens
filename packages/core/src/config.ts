import { cpus } from "node:os";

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
