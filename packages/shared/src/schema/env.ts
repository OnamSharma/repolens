import { z } from "zod";

/**
 * A single environment variable the project consumes, with where it is used.
 * Powers the Environment Analyzer (.env documentation).
 */
export const EnvVarSchema = z.object({
  name: z.string(),
  required: z.boolean().default(true),
  default: z.string().optional(),
  example: z.string().optional(),
  description: z.string().optional(),
  /** Whether the value looks sensitive (secret/token/key/password). */
  secret: z.boolean().default(false),
  /** Repo-root-relative POSIX paths where the variable is referenced. */
  usedIn: z.array(z.string()).default([]),
});
export type EnvVar = z.infer<typeof EnvVarSchema>;
