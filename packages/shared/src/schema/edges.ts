import { z } from "zod";

/**
 * A single discriminated edge type — the deliberate core decision of RepoLens.
 * Dependency graphs, dead-code, circular-dependency detection and Mermaid
 * diagrams are all *queries over this one relation*, never separate graphs.
 *
 * `from`/`to` reference node ids (file, symbol, or module) — the `fromKind` /
 * `toKind` tags say which namespace each endpoint lives in.
 */
export const EdgeKindSchema = z.enum([
  "imports", // file/module imports another
  "exports", // re-export relationship
  "calls", // symbol calls symbol
  "extends", // class extends / interface extends
  "implements", // class implements interface
  "renders", // component renders component
  "uses-hook", // component uses hook
  "reads-env", // symbol/file reads an env var
  "queries-table", // symbol queries a DB table/model
  "handles-route", // symbol handles an API route
  "references", // generic symbol reference
]);
export type EdgeKind = z.infer<typeof EdgeKindSchema>;

export const EndpointKindSchema = z.enum(["file", "symbol", "module", "external"]);
export type EndpointKind = z.infer<typeof EndpointKindSchema>;

export const EdgeSchema = z.object({
  kind: EdgeKindSchema,
  from: z.string(),
  fromKind: EndpointKindSchema,
  to: z.string(),
  toKind: EndpointKindSchema,
  /**
   * True when `to` could not be resolved to an in-repo node (e.g. a bare npm
   * import). Kept so dependency analysis can separate internal vs external.
   */
  external: z.boolean().default(false),
  /** Optional weight (e.g. number of call sites) for ranking/visualisation. */
  weight: z.number().int().positive().optional(),
});
export type Edge = z.infer<typeof EdgeSchema>;
