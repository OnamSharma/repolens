import { z } from "zod";
import {
  FileIdSchema,
  FileRoleSchema,
  LanguageSchema,
  ModuleIdSchema,
  SpanSchema,
  SymbolIdSchema,
} from "./primitives.js";

/**
 * A single file discovered by the scanner. `hash` is the content hash used for
 * incremental caching: if it is unchanged, downstream stages reuse prior work.
 */
export const FileNodeSchema = z.object({
  id: FileIdSchema,
  /** Repo-root-relative POSIX path, e.g. `src/auth/login.ts`. */
  path: z.string(),
  language: LanguageSchema,
  role: FileRoleSchema,
  /** Lines of code (non-blank, non-comment where known). */
  loc: z.number().int().nonnegative(),
  /** Total byte size on disk. */
  bytes: z.number().int().nonnegative(),
  /** Content hash (sha256, hex) for incremental caching. */
  hash: z.string(),
  /** Owning module (folder) id, if assigned. */
  moduleId: ModuleIdSchema.optional(),
});
export type FileNode = z.infer<typeof FileNodeSchema>;

/** The kind of a code symbol. Language-agnostic superset. */
export const SymbolKindSchema = z.enum([
  "function",
  "method",
  "class",
  "interface",
  "type",
  "enum",
  "variable",
  "constant",
  "component", // React/Vue/Svelte component
  "hook", // React hook
  "route", // HTTP/route handler
  "model", // ORM entity / DB model
  "module", // ES module namespace
  "unknown",
]);
export type SymbolKind = z.infer<typeof SymbolKindSchema>;

/** Export visibility of a symbol. */
export const VisibilitySchema = z.enum([
  "public",
  "default-export",
  "private",
  "internal",
]);
export type Visibility = z.infer<typeof VisibilitySchema>;

/**
 * A named declaration extracted from source: function, class, component, route,
 * model, etc. This is the primary unit the analyzer and AI layer reason over.
 */
export const SymbolNodeSchema = z.object({
  id: SymbolIdSchema,
  name: z.string(),
  kind: SymbolKindSchema,
  fileId: FileIdSchema,
  span: SpanSchema,
  visibility: VisibilitySchema.default("private"),
  /** Rendered signature, e.g. `login(email: string): Promise<Session>`. */
  signature: z.string().optional(),
  /** Leading doc comment / docstring, stripped of comment markers. */
  docstring: z.string().optional(),
  /** True when the symbol is asynchronous. */
  isAsync: z.boolean().optional(),
  /** Free-form language- or plugin-specific attributes. */
  tags: z.array(z.string()).default([]),
});
export type SymbolNode = z.infer<typeof SymbolNodeSchema>;

/**
 * A module = a directory with inferred purpose. Cohesion is 0..1: the fraction
 * of a module's edges that stay inside the module (high = well-encapsulated).
 */
export const ModuleNodeSchema = z.object({
  id: ModuleIdSchema,
  /** Repo-root-relative POSIX directory path. */
  path: z.string(),
  name: z.string(),
  fileIds: z.array(FileIdSchema).default([]),
  /** One-line inferred purpose (deterministic heuristic; AI may refine). */
  purpose: z.string().optional(),
  cohesion: z.number().min(0).max(1).optional(),
});
export type ModuleNode = z.infer<typeof ModuleNodeSchema>;
