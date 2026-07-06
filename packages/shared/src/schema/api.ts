import { z } from "zod";
import { SymbolIdSchema } from "./primitives.js";

export const HttpMethodSchema = z.enum([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "HEAD",
  "ALL",
]);
export type HttpMethod = z.infer<typeof HttpMethodSchema>;

export const ApiStyleSchema = z.enum([
  "rest",
  "graphql",
  "trpc",
  "express",
  "nestjs",
  "fastapi",
  "unknown",
]);
export type ApiStyle = z.infer<typeof ApiStyleSchema>;

export const ApiParamSchema = z.object({
  name: z.string(),
  in: z.enum(["path", "query", "body", "header"]).default("query"),
  type: z.string().optional(),
  required: z.boolean().default(false),
  description: z.string().optional(),
});
export type ApiParam = z.infer<typeof ApiParamSchema>;

/**
 * A normalized API endpoint. REST, tRPC, GraphQL and FastAPI all collapse into
 * this single shape so one renderer documents them uniformly.
 */
export const ApiEndpointSchema = z.object({
  id: z.string(),
  style: ApiStyleSchema,
  method: HttpMethodSchema.default("GET"),
  /** Route path or procedure name, e.g. `/api/users/:id` or `user.byId`. */
  path: z.string(),
  /** Handler symbol, if resolved. */
  handlerSymbolId: SymbolIdSchema.optional(),
  params: z.array(ApiParamSchema).default([]),
  responseType: z.string().optional(),
  /** Detected auth requirement, e.g. `bearer`, `session`, `none`. */
  auth: z.string().optional(),
  description: z.string().optional(),
});
export type ApiEndpoint = z.infer<typeof ApiEndpointSchema>;
