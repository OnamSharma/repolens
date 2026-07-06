import { z } from "zod";

/**
 * Branded id types. Ids are deterministic content-addressed strings so that
 * two runs over the same repo produce identical graphs (reproducibility is a
 * core RepoLens guarantee). See {@link ../ids.ts} for construction helpers.
 */
export const FileIdSchema = z.string().min(1).brand<"FileId">();
export type FileId = z.infer<typeof FileIdSchema>;

export const SymbolIdSchema = z.string().min(1).brand<"SymbolId">();
export type SymbolId = z.infer<typeof SymbolIdSchema>;

export const ModuleIdSchema = z.string().min(1).brand<"ModuleId">();
export type ModuleId = z.infer<typeof ModuleIdSchema>;

/** A 0-based line/column position within a file. */
export const PositionSchema = z.object({
  line: z.number().int().nonnegative(),
  column: z.number().int().nonnegative(),
});
export type Position = z.infer<typeof PositionSchema>;

/** A source span. `start`/`end` are inclusive-exclusive by convention. */
export const SpanSchema = z.object({
  start: PositionSchema,
  end: PositionSchema,
});
export type Span = z.infer<typeof SpanSchema>;

/** Supported source languages. Phase 1 = ts/js/py; the rest are Phase 2. */
export const LanguageSchema = z.enum([
  "typescript",
  "javascript",
  "tsx",
  "jsx",
  "python",
  "go",
  "java",
  "rust",
  "php",
  "csharp",
  "cpp",
  "unknown",
]);
export type Language = z.infer<typeof LanguageSchema>;

/** How a file participates in the project. */
export const FileRoleSchema = z.enum([
  "source",
  "test",
  "config",
  "asset",
  "doc",
  "generated",
  "unknown",
]);
export type FileRole = z.infer<typeof FileRoleSchema>;
