import { toPosix, type FileId } from "@repolens/shared";
import type { RawImport } from "@repolens/parser";

/** Candidate source extensions tried when a relative import omits one. */
const EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts", ".py"];
// JS barrel files and the Python package initializer both act as directory entrypoints.
const INDEX_FILES = [
  ...[".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].map((e) => `/index${e}`),
  "/__init__.py",
];

/** Join & normalise a POSIX path, collapsing `.`/`..` segments. */
export function joinPosix(base: string, rel: string): string {
  const stack: string[] = base.split("/");
  for (const part of rel.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

function dirname(p: string): string {
  const idx = p.lastIndexOf("/");
  return idx < 0 ? "" : p.slice(0, idx);
}

/** Strip a JS/TS extension so TS-style `./x.js` can match `x.ts` on disk. */
function stripExt(p: string): string {
  const m = p.match(/\.(?:[cm]?[jt]sx?)$/);
  return m ? p.slice(0, -m[0].length) : p;
}

export interface ResolveResult {
  /** Resolved in-repo file id, or undefined when external/unresolved. */
  target?: FileId;
  external: boolean;
}

/**
 * Resolve one import specifier against the set of known repo files.
 *
 * Bare specifiers (`react`, `@scope/pkg`) are external. Relative specifiers are
 * matched against known files trying common extensions and `index.*` — the same
 * heuristics bundlers use, but without touching the filesystem (the file set is
 * pre-scanned), which keeps resolution fast and worker-safe.
 */
export function resolveImport(specifier: string, fromPath: string, known: Set<string>): ResolveResult {
  const isRelative = specifier.startsWith(".") || specifier.startsWith("/");
  if (!isRelative) return { external: true };

  const abs = toPosix(joinPosix(dirname(fromPath), specifier));
  const bare = stripExt(abs);

  const candidates = [
    abs,
    ...EXTENSIONS.map((e) => bare + e),
    ...INDEX_FILES.map((f) => bare + f),
  ];
  for (const c of candidates) {
    if (known.has(c)) return { target: c as FileId, external: false };
  }
  return { external: false }; // relative but unresolved (missing file)
}

/** Build resolved import edges for a batch of raw imports. */
export function resolveImports(
  imports: readonly RawImport[],
  knownPaths: Iterable<string>,
): Array<{ raw: RawImport; result: ResolveResult }> {
  const known = knownPaths instanceof Set ? knownPaths : new Set(knownPaths);
  return imports.map((raw) => ({ raw, result: resolveImport(raw.specifier, raw.fromPath, known) }));
}
