import { createHash } from "node:crypto";
import type { FileId, ModuleId, SymbolId } from "./schema/primitives.js";

/** Short, stable hash used to keep ids compact but collision-resistant. */
function shortHash(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 12);
}

/**
 * File id = the repo-relative POSIX path itself. Paths are unique within a
 * repo and human-readable in serialized graphs, which aids debugging.
 */
export function fileId(relPath: string): FileId {
  return toPosix(relPath) as FileId;
}

/** Module id = `mod:<dir>` for a repo-relative directory path. */
export function moduleId(relDir: string): ModuleId {
  const dir = toPosix(relDir) || ".";
  return `mod:${dir}` as ModuleId;
}

/**
 * Symbol id = `<fileId>#<name>@<line>` plus a short hash of the same, so that
 * overloads/duplicates on one line stay distinct while ids remain stable
 * across runs (reproducibility guarantee).
 */
export function symbolId(relPath: string, name: string, line: number): SymbolId {
  const base = `${toPosix(relPath)}#${name}@${line}`;
  return `${base}~${shortHash(base)}` as SymbolId;
}

/** Content hash for incremental caching (sha256 hex of file contents). */
export function contentHash(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Normalise Windows separators to POSIX so ids are platform-independent. */
export function toPosix(p: string): string {
  return p.replace(/\\/g, "/");
}
