import type { FileAnalyzer, FileContribution } from "@repolens/core";
import type { Finding, FileNode, Severity } from "@repolens/shared";
import { findingId, redact, spanFromOffset } from "../util.js";

interface SecretRule {
  rule: string;
  title: string;
  severity: Severity;
  regex: RegExp;
  /** Which capture group holds the secret value (default 0 = whole match). */
  group?: number;
}

/**
 * High-signal secret patterns. Provider-specific tokens are near-zero false
 * positive, so they are `critical` with confidence 1; the generic
 * assignment rule is noisier, so it is downgraded and placeholder-filtered.
 */
const RULES: SecretRule[] = [
  { rule: "aws-access-key-id", title: "AWS Access Key ID", severity: "critical", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { rule: "github-token", title: "GitHub personal access token", severity: "critical", regex: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g },
  { rule: "slack-token", title: "Slack token", severity: "critical", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { rule: "google-api-key", title: "Google API key", severity: "high", regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { rule: "stripe-secret-key", title: "Stripe secret key", severity: "critical", regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/g },
  { rule: "private-key", title: "Private key material", severity: "critical", regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g },
  { rule: "jwt", title: "Hardcoded JWT", severity: "medium", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  {
    rule: "generic-secret-assignment",
    title: "Hardcoded credential",
    severity: "high",
    regex:
      /(?:api[_-]?key|secret|token|password|passwd|pwd|access[_-]?key|auth)["']?\s*[:=]\s*["']([^"'\n]{8,})["']/gi,
    group: 1,
  },
];

const PLACEHOLDER = /^(?:your|xxx+|changeme|example|placeholder|todo|test|dummy|sample|<.*>|\$\{|process\.env|import\.meta)/i;
const EXAMPLE_ENV = /\.env\.(?:example|sample|template|dist)$/i;

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER.test(value.trim()) || value.includes("process.env") || value.includes("${");
}

/**
 * Detects hardcoded secrets, API keys and private keys. Values are redacted in
 * the finding so the report itself never leaks the secret.
 */
export const secretsAnalyzer: FileAnalyzer = {
  id: "secrets",

  supports(file: FileNode): boolean {
    if (file.role === "asset" || file.role === "generated" || file.role === "test") return false;
    // Skip example env files — placeholders there are expected, not leaks.
    return !EXAMPLE_ENV.test(file.path);
  },

  analyzeFile({ file, content }): FileContribution {
    interface Candidate {
      finding: Finding;
      valueStart: number;
      valueEnd: number;
      generic: boolean;
    }
    const candidates: Candidate[] = [];

    for (const rule of RULES) {
      const generic = rule.rule === "generic-secret-assignment";
      rule.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.regex.exec(content)) !== null) {
        const value = rule.group ? match[rule.group] : match[0];
        if (!value) continue;
        if (generic && isPlaceholder(value)) continue;

        // Locate the secret *value* within the match for overlap detection.
        const valueStart = match.index + (rule.group ? match[0].indexOf(value) : 0);
        candidates.push({
          valueStart,
          valueEnd: valueStart + value.length,
          generic,
          finding: {
            id: findingId(["secret", file.path, rule.rule, match.index]),
            kind: "hardcoded-secret",
            severity: rule.severity,
            rule: `secret/${rule.rule}`,
            title: rule.title,
            description: `A ${rule.title.toLowerCase()} appears to be hardcoded (value redacted): \`${redact(value)}\`.`,
            path: file.path,
            span: spanFromOffset(content, match.index, match[0].length),
            recommendation:
              "Move this value to an environment variable or a secrets manager, rotate the exposed credential, and remove it from version control history.",
            confidence: generic ? 0.6 : 1,
          },
        });
      }
    }

    // Drop the noisy generic finding when a specific rule already covers the
    // same secret value (avoids double-reporting one credential).
    const specific = candidates.filter((c) => !c.generic);
    const findings = candidates
      .filter(
        (c) =>
          !c.generic ||
          !specific.some((s) => c.valueStart < s.valueEnd && s.valueStart < c.valueEnd),
      )
      .map((c) => c.finding);

    return { findings };
  },
};
