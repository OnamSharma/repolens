import type { FileRole, Language } from "@repolens/shared";

const EXT_LANGUAGE: Record<string, Language> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "jsx",
  ".py": "python",
  ".pyi": "python",
  ".go": "go",
  ".java": "java",
  ".rs": "rust",
  ".php": "php",
  ".cs": "csharp",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".hpp": "cpp",
};

/** Detect a file's language from its extension. */
export function detectLanguage(path: string): Language {
  const dot = path.lastIndexOf(".");
  if (dot < 0) return "unknown";
  const ext = path.slice(dot).toLowerCase();
  return EXT_LANGUAGE[ext] ?? "unknown";
}

const TEST_RE = /(?:^|\/)(?:__tests__|test|tests|spec)\/|\.(?:test|spec)\.[cm]?[jt]sx?$|_test\.py$|test_.*\.py$/i;
const CONFIG_RE =
  /(?:^|\/)(?:\.[^/]+rc(?:\.[^/]+)?|[^/]*\.config\.[cm]?[jt]s|tsconfig[^/]*\.json|package\.json|pnpm-workspace\.yaml|pyproject\.toml|requirements[^/]*\.txt|go\.(?:mod|sum)|Cargo\.(?:toml|lock)|Dockerfile|docker-compose\.ya?ml)$/i;
const DOC_RE = /\.(?:md|mdx|rst|txt)$/i;
const ASSET_RE =
  /\.(?:png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|mp4|mp3|wav|pdf|css|scss|less)$/i;
const GENERATED_RE = /(?:^|\/)(?:dist|build|out|\.next|coverage|node_modules|__generated__)\//i;

/** Classify how a file participates in the project (source/test/config/…). */
export function detectRole(path: string, language: Language): FileRole {
  if (GENERATED_RE.test(path)) return "generated";
  if (TEST_RE.test(path)) return "test";
  if (CONFIG_RE.test(path)) return "config";
  if (DOC_RE.test(path)) return "doc";
  if (ASSET_RE.test(path)) return "asset";
  if (language === "unknown") return "unknown";
  return "source";
}

/** True if the language has a parser backend available. */
export function isParsable(language: Language): boolean {
  return (
    language === "typescript" ||
    language === "tsx" ||
    language === "javascript" ||
    language === "jsx" ||
    language === "python" ||
    language === "go"
  );
}
