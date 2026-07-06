import { z } from "zod";
import { ApiEndpointSchema } from "./api.js";
import { DataModelSchema } from "./data.js";
import { EdgeSchema } from "./edges.js";
import { EnvVarSchema } from "./env.js";
import { FindingSchema } from "./findings.js";
import { FileNodeSchema, ModuleNodeSchema, SymbolNodeSchema } from "./nodes.js";
import { LanguageSchema } from "./primitives.js";
import { StackFactsSchema } from "./stack.js";

/** Provenance / summary metadata for a graph. */
export const RepoMetaSchema = z.object({
  /** Absolute path of the scanned repository root. */
  root: z.string(),
  /** Project name (from package.json/pyproject, else directory name). */
  name: z.string(),
  scannedAt: z.string().datetime(),
  /** RepoLens schema version this graph was produced with. */
  schemaVersion: z.string(),
  languages: z.array(LanguageSchema).default([]),
  /** Total counts for quick display without walking arrays. */
  counts: z
    .object({
      files: z.number().int().nonnegative().default(0),
      symbols: z.number().int().nonnegative().default(0),
      edges: z.number().int().nonnegative().default(0),
      modules: z.number().int().nonnegative().default(0),
      loc: z.number().int().nonnegative().default(0),
    })
    .default({}),
});
export type RepoMeta = z.infer<typeof RepoMetaSchema>;

/**
 * The RepoGraph — RepoLens' single intermediate representation.
 *
 * Every capability (README, diagrams, dependency graph, security report, AI
 * chat) is a *renderer over this one model*. Parsers and analyzers write into
 * it; generators and the web app read from it. It is fully serialisable
 * (JSON) and validated by this schema on load, guaranteeing plugins can only
 * produce well-formed graphs.
 */
export const RepoGraphSchema = z.object({
  meta: RepoMetaSchema,
  files: z.array(FileNodeSchema).default([]),
  symbols: z.array(SymbolNodeSchema).default([]),
  edges: z.array(EdgeSchema).default([]),
  modules: z.array(ModuleNodeSchema).default([]),
  stack: StackFactsSchema.default({}),
  apis: z.array(ApiEndpointSchema).default([]),
  data: z.array(DataModelSchema).default([]),
  env: z.array(EnvVarSchema).default([]),
  findings: z.array(FindingSchema).default([]),
});
export type RepoGraph = z.infer<typeof RepoGraphSchema>;

/** Current RepoGraph schema version. Bump on breaking IR changes. */
export const SCHEMA_VERSION = "0.1.0";

/** Parse & validate an untrusted object (e.g. a cached/plugin-produced graph). */
export function parseRepoGraph(input: unknown): RepoGraph {
  return RepoGraphSchema.parse(input);
}

/** Create an empty, valid graph for a freshly discovered repo. */
export function emptyRepoGraph(root: string, name: string): RepoGraph {
  return RepoGraphSchema.parse({
    meta: {
      root,
      name,
      scannedAt: new Date().toISOString(),
      schemaVersion: SCHEMA_VERSION,
      languages: [],
      counts: {},
    },
  });
}
