import { createHash } from "node:crypto";
import type { Span } from "@repolens/shared";

/** Convert a character offset into a 0-based line/column position. */
export function positionAt(content: string, offset: number): { line: number; column: number } {
  let line = 0;
  let last = 0;
  for (let i = 0; i < offset && i < content.length; i++) {
    if (content[i] === "\n") {
      line++;
      last = i + 1;
    }
  }
  return { line, column: offset - last };
}

/** Build a source span covering `[offset, offset+length)`. */
export function spanFromOffset(content: string, offset: number, length: number): Span {
  return {
    start: positionAt(content, offset),
    end: positionAt(content, offset + length),
  };
}

/** Deterministic finding id from its salient parts (stable across runs). */
export function findingId(parts: (string | number | undefined)[]): string {
  return createHash("sha256").update(parts.filter((p) => p !== undefined).join("|")).digest("hex").slice(0, 16);
}

/** The whole line of text containing `offset`, trimmed — handy for evidence. */
export function lineAt(content: string, offset: number): string {
  const start = content.lastIndexOf("\n", offset - 1) + 1;
  let end = content.indexOf("\n", offset);
  if (end < 0) end = content.length;
  return content.slice(start, end).trim();
}

/**
 * Cheap heuristic: is `offset` inside a string literal or a line comment on its
 * line? Used to stop code-keyword rules (eval, innerHTML…) from firing on the
 * keyword when it merely appears inside a string or comment — e.g. the text
 * `"Use of eval()"`. Not a full lexer, but removes a whole class of false
 * positives at near-zero cost. Deliberately NOT applied to SQL/secret rules,
 * which target string contents by design.
 */
export function isInStringOrComment(content: string, offset: number): boolean {
  const lineStart = content.lastIndexOf("\n", offset - 1) + 1;
  const prefix = content.slice(lineStart, offset).replace(/\\./g, "");
  if (prefix.includes("//") || /(?:^|\s)#/.test(prefix)) return true;
  const odd = (ch: string): boolean => (prefix.split(ch).length - 1) % 2 === 1;
  return odd('"') || odd("'") || odd("`");
}

/** Redact all but the first/last few chars of a secret for safe display. */
export function redact(value: string): string {
  if (value.length <= 8) return "•".repeat(value.length);
  return `${value.slice(0, 3)}${"•".repeat(Math.min(12, value.length - 6))}${value.slice(-3)}`;
}
