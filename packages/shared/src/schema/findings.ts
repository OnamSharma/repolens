import { z } from "zod";
import { SpanSchema } from "./primitives.js";

/** Unified severity across security, dead-code and dependency findings. */
export const SeveritySchema = z.enum(["critical", "high", "medium", "low", "info"]);
export type Severity = z.infer<typeof SeveritySchema>;

/** The category of an analyzer finding. */
export const FindingKindSchema = z.enum([
  "hardcoded-secret",
  "unsafe-eval",
  "sql-injection",
  "command-injection",
  "xss",
  "csrf",
  "insecure-dependency",
  "dead-code",
  "circular-dependency",
  "unused-dependency",
  "missing-env-doc",
]);
export type FindingKind = z.infer<typeof FindingKindSchema>;

/**
 * A single deterministic analyzer result. Findings are produced with *zero AI*
 * so they are 100% reproducible and unit-testable. The AI layer may later add
 * a plain-English explanation, but never invents findings.
 */
export const FindingSchema = z.object({
  id: z.string(),
  kind: FindingKindSchema,
  severity: SeveritySchema,
  title: z.string(),
  /** What was detected and why it matters. */
  description: z.string(),
  /** Repo-root-relative POSIX path of the offending file, if applicable. */
  path: z.string().optional(),
  span: SpanSchema.optional(),
  /** Short remediation guidance. */
  recommendation: z.string().optional(),
  /** Stable rule identifier, e.g. `secret/aws-access-key`. */
  rule: z.string().optional(),
  /** Confidence 0..1; deterministic rules default to 1. */
  confidence: z.number().min(0).max(1).default(1),
});
export type Finding = z.infer<typeof FindingSchema>;
