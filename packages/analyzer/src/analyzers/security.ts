import type { FileAnalyzer, FileContribution } from "@repolens/core";
import type { FindingKind, Finding, FileNode, Severity } from "@repolens/shared";
import { findingId, isInStringOrComment, lineAt, spanFromOffset } from "../util.js";

interface SecurityRule {
  rule: string;
  kind: FindingKind;
  title: string;
  severity: Severity;
  regex: RegExp;
  confidence: number;
  recommendation: string;
  /** Restrict to certain languages when a pattern is language-specific. */
  languages?: FileNode["language"][];
  /**
   * When true, the pattern is only meaningful as executable code, so matches
   * inside string literals or comments are skipped (e.g. the word "eval" in a
   * message string). SQL rules leave this false — they target string contents.
   */
  codeContext?: boolean;
}

const RULES: SecurityRule[] = [
  {
    rule: "eval",
    kind: "unsafe-eval",
    title: "Use of eval()",
    severity: "high",
    regex: /\beval\s*\(/g,
    confidence: 0.7,
    recommendation: "Avoid eval(); parse data explicitly (e.g. JSON.parse) or use a safe interpreter.",
  },
  {
    rule: "new-function",
    kind: "unsafe-eval",
    title: "Dynamic code via new Function()",
    severity: "medium",
    regex: /\bnew\s+Function\s*\(/g,
    confidence: 0.6,
    recommendation: "Constructing functions from strings executes arbitrary code; refactor to static functions.",
  },
  {
    rule: "command-injection-node",
    kind: "command-injection",
    title: "Possible command injection",
    severity: "high",
    // exec/execSync whose argument interpolates (`${…}`) or concatenates (+).
    regex: /\b(?:child_process\.)?(?:exec|execSync)\s*\(\s*(?:`[^`]*\$\{|[^)'"`]*\+)/g,
    confidence: 0.8,
    recommendation: "Use execFile/spawn with an argument array instead of building a shell string from user input.",
  },
  {
    rule: "command-injection-python",
    kind: "command-injection",
    title: "Possible command injection",
    severity: "high",
    regex: /\bos\.system\s*\(|\bsubprocess\.[A-Za-z_]+\([^)]*shell\s*=\s*True/g,
    confidence: 0.7,
    languages: ["python"],
    recommendation: "Avoid shell=True / os.system with untrusted input; pass an argument list to subprocess.run.",
  },
  {
    rule: "sql-injection-template",
    kind: "sql-injection",
    title: "Possible SQL injection (string interpolation)",
    severity: "high",
    regex: /`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{[^`]*`/gis,
    confidence: 0.7,
    recommendation: "Use parameterised queries / prepared statements instead of interpolating values into SQL.",
  },
  {
    rule: "sql-injection-concat",
    kind: "sql-injection",
    title: "Possible SQL injection (string concatenation)",
    severity: "high",
    regex: /["'][^"']*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^"']*["']\s*\+/gi,
    confidence: 0.6,
    recommendation: "Use parameterised queries / prepared statements instead of concatenating values into SQL.",
  },
  {
    rule: "xss-dangerously-set-inner-html",
    kind: "xss",
    title: "Unescaped HTML via dangerouslySetInnerHTML",
    severity: "medium",
    // Require the JSX prop assignment so the bare identifier (e.g. in a rule or
    // type definition) doesn't match — only real usage does.
    regex: /dangerouslySetInnerHTML\s*=/g,
    confidence: 0.55,
    recommendation: "Sanitise HTML (e.g. DOMPurify) before injecting, or render as text.",
  },
  {
    rule: "xss-inner-html",
    kind: "xss",
    title: "Assignment to innerHTML",
    severity: "medium",
    regex: /\.innerHTML\s*=/g,
    confidence: 0.5,
    recommendation: "Prefer textContent or sanitise the HTML before assigning to innerHTML.",
  },
];

/** Static heuristic security scanner. Flags patterns; confidence reflects noise. */
export const securityAnalyzer: FileAnalyzer = {
  id: "security",

  supports(file: FileNode): boolean {
    // Test files routinely contain intentional "dangerous" snippets as fixtures.
    return file.role === "source";
  },

  analyzeFile({ file, content }): FileContribution {
    const findings: Finding[] = [];
    for (const rule of RULES) {
      if (rule.languages && !rule.languages.includes(file.language)) continue;
      // SQL rules deliberately match string contents; everything else must be
      // real code, so skip matches inside strings/comments.
      const guarded = rule.codeContext ?? rule.kind !== "sql-injection";
      rule.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.regex.exec(content)) !== null) {
        const offset = match.index;
        if (guarded && isInStringOrComment(content, offset)) {
          if (match[0].length === 0) rule.regex.lastIndex++;
          continue;
        }
        findings.push({
          id: findingId([rule.kind, file.path, rule.rule, offset]),
          kind: rule.kind,
          severity: rule.severity,
          rule: `security/${rule.rule}`,
          title: rule.title,
          description: `${rule.title}: \`${lineAt(content, offset).slice(0, 140)}\``,
          path: file.path,
          span: spanFromOffset(content, offset, match[0].length),
          recommendation: rule.recommendation,
          confidence: rule.confidence,
        });
        if (match[0].length === 0) rule.regex.lastIndex++; // guard against zero-width
      }
    }
    return { findings };
  },
};
