import type { FileAnalyzer, FileContribution } from "@repolens/core";
import type { EnvVar, FileNode } from "@repolens/shared";

const DOTENV_RE = /(?:^|\/)\.env(?:\.[\w.-]+)?$/;
const SECRET_NAME_RE = /(secret|token|password|passwd|pwd|api[_-]?key|apikey|auth|private|credential|access[_-]?key)/i;
const PLACEHOLDER_VALUE = /^(?:|your.*|xxx+|changeme|example|placeholder|<.*>|\.\.\.)$/i;

/** Usage patterns across JS/TS and Python. */
const USAGE_PATTERNS: RegExp[] = [
  /process\.env\.([A-Z0-9_]+)/g,
  /process\.env\[\s*["']([A-Za-z0-9_]+)["']\s*\]/g,
  /import\.meta\.env\.([A-Z0-9_]+)/g,
  /os\.environ\[\s*["']([A-Za-z0-9_]+)["']\s*\]/g,
  /os\.environ\.get\(\s*["']([A-Za-z0-9_]+)["']/g,
  /os\.getenv\(\s*["']([A-Za-z0-9_]+)["']/g,
];

function isDotenv(path: string): boolean {
  return DOTENV_RE.test(path);
}

function isSecret(name: string): boolean {
  return SECRET_NAME_RE.test(name);
}

/** Parse `KEY=value` declarations from a dotenv file. */
function parseDotenv(path: string, content: string): EnvVar[] {
  const example = /\.env\.(?:example|sample|template|dist)$/i.test(path);
  const out: EnvVar[] = [];
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const name = line.slice(0, eq).replace(/^export\s+/, "").trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
    let value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    const hasReal = value.length > 0 && !PLACEHOLDER_VALUE.test(value);
    out.push({
      name,
      // Example files declare the contract; real .env with a value = optional-with-default.
      required: !hasReal,
      default: hasReal ? value : undefined,
      example: value || undefined,
      secret: isSecret(name),
      usedIn: [path],
    });
  }
  return out;
}

/** Detect env-var reads in source code. */
function parseUsages(path: string, content: string): EnvVar[] {
  const names = new Set<string>();
  for (const pattern of USAGE_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(content)) !== null) {
      if (m[1]) names.add(m[1]);
    }
  }
  return [...names].map((name) => ({
    name,
    required: true,
    secret: isSecret(name),
    usedIn: [path],
  }));
}

/**
 * Environment analyzer: contributes an `EnvVar` per variable, merging usage
 * sites from source with declarations/defaults from `.env*` files. The engine
 * de-duplicates by name (see `mergeEnvVars`), so one authoritative row results.
 */
export const envAnalyzer: FileAnalyzer = {
  id: "env",

  supports(file: FileNode): boolean {
    if (isDotenv(file.path)) return true;
    return file.role === "source";
  },

  analyzeFile({ file, content }): FileContribution {
    const env = isDotenv(file.path)
      ? parseDotenv(file.path, content)
      : parseUsages(file.path, content);
    return { env };
  },
};
