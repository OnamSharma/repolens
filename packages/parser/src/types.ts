import type { FileId, Language, Span, SymbolNode } from "@repolens/shared";

/**
 * A raw, *unresolved* import as seen in source. The graph package resolves
 * `specifier` to an in-repo FileId (or marks it external) — the parser never
 * touches the filesystem beyond the file it was given, keeping it pure and
 * trivially parallelisable across worker threads.
 */
export interface RawImport {
  fromFileId: FileId;
  fromPath: string;
  /** Module specifier exactly as written, e.g. `./auth`, `react`. */
  specifier: string;
  /** Imported bindings; `imported` is the source name, `local` the alias. */
  names: Array<{ imported: string; local: string }>;
  isTypeOnly: boolean;
  span: Span;
}

/** Everything a parser extracts from one file. */
export interface ParsedFile {
  symbols: SymbolNode[];
  imports: RawImport[];
}

/** Input handed to a language parser. Content is pre-read; path is POSIX. */
export interface ParseInput {
  fileId: FileId;
  /** Repo-root-relative POSIX path. */
  path: string;
  language: Language;
  content: string;
}

/**
 * Contract every language backend implements. Phase 1 ships a TypeScript
 * Compiler API parser for ts/js; Tree-sitter and Python-AST backends plug in
 * behind this same interface in Phase 2 without touching downstream packages.
 */
export interface LanguageParser {
  /** Stable identifier, e.g. `typescript`, `python`. */
  readonly id: string;
  /** Languages this parser can handle. */
  readonly languages: readonly Language[];
  parse(input: ParseInput): ParsedFile;
}
