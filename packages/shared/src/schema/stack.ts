import { z } from "zod";

/** A detected technology with evidence for why it was detected. */
export const DetectedTechSchema = z.object({
  name: z.string(),
  /** e.g. `framework`, `orm`, `ci`, `cloud`, `database`, `bundler`. */
  category: z.string(),
  version: z.string().optional(),
  /** Human-readable evidence, e.g. `dependency "next" in package.json`. */
  evidence: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).default(1),
});
export type DetectedTech = z.infer<typeof DetectedTechSchema>;

export const PackageManagerSchema = z.enum([
  "npm",
  "pnpm",
  "yarn",
  "bun",
  "pip",
  "poetry",
  "uv",
  "go",
  "cargo",
  "unknown",
]);
export type PackageManager = z.infer<typeof PackageManagerSchema>;

/**
 * High-level facts about the project's technology stack, produced by the
 * scanner/analyzer. Powers the "Repository Scanner" output and README badges.
 */
export const StackFactsSchema = z.object({
  languages: z.array(z.string()).default([]),
  packageManager: PackageManagerSchema.default("unknown"),
  isMonorepo: z.boolean().default(false),
  workspaces: z.array(z.string()).default([]),
  frameworks: z.array(DetectedTechSchema).default([]),
  databases: z.array(DetectedTechSchema).default([]),
  orms: z.array(DetectedTechSchema).default([]),
  ci: z.array(DetectedTechSchema).default([]),
  cloud: z.array(DetectedTechSchema).default([]),
  buildTools: z.array(DetectedTechSchema).default([]),
  hasDocker: z.boolean().default(false),
  libraries: z.array(DetectedTechSchema).default([]),
});
export type StackFacts = z.infer<typeof StackFactsSchema>;
