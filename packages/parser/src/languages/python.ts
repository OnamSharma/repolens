import { symbolId, type Language, type SymbolNode, type Visibility } from "@repolens/shared";
import type { LanguageParser, ParsedFile, ParseInput, RawImport } from "../types.js";

/**
 * Pure-TypeScript Python parser (no native Tree-sitter). It walks lines with
 * indentation tracking to extract functions, async functions, classes and
 * methods, their docstrings and signatures, plus import statements.
 *
 * Choosing a dependency-free parser keeps `npx @onamsharma/repolens` install-free and
 * cross-platform. It handles the overwhelming majority of real code; unusual
 * constructs degrade gracefully (a missed symbol, never a crash), consistent
 * with RepoLens' deterministic, best-effort philosophy.
 */
export class PythonParser implements LanguageParser {
  readonly id = "python";
  readonly languages: readonly Language[] = ["python"];

  parse(input: ParseInput): ParsedFile {
    const symbols: SymbolNode[] = [];
    const imports: RawImport[] = [];
    const lines = input.content.split("\n");

    // Stack of enclosing class scopes: [{ name, indent }].
    const classStack: Array<{ name: string; indent: number }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const trimmed = line.trim();
      if (trimmed.length === 0 || trimmed.startsWith("#")) continue;
      const indent = line.length - line.trimStart().length;

      // Leave class scopes we've dedented out of.
      while (classStack.length > 0 && indent <= classStack[classStack.length - 1]!.indent) {
        classStack.pop();
      }

      const imp = parseImport(trimmed, input, i, indent);
      if (imp) {
        imports.push(...imp);
        continue;
      }

      const classMatch = trimmed.match(/^class\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?\s*:/);
      if (classMatch) {
        const name = classMatch[1]!;
        symbols.push(
          makeSymbol(input, name, "class", i, indent, {
            docstring: docstringAt(lines, i + 1),
            signature: classMatch[2] ? `class ${name}(${classMatch[2].trim()})` : `class ${name}`,
          }),
        );
        classStack.push({ name, indent });
        continue;
      }

      const fnMatch = trimmed.match(/^(async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
      if (fnMatch) {
        const isAsync = Boolean(fnMatch[1]);
        const bare = fnMatch[2]!;
        const owner = classStack.length > 0 ? classStack[classStack.length - 1] : undefined;
        const isMethod = owner !== undefined && indent > owner.indent;
        const name = isMethod ? `${owner!.name}.${bare}` : bare;
        symbols.push(
          makeSymbol(input, name, isMethod ? "method" : "function", i, indent, {
            isAsync,
            signature: signatureFrom(lines, i, isAsync),
            docstring: docstringAt(lines, i + 1),
            visibility: visibilityOf(bare, isMethod),
          }),
        );
        continue;
      }

      // Top-level constant (ALL_CAPS = …) — a common Python config idiom.
      if (indent === 0) {
        const constMatch = trimmed.match(/^([A-Z_][A-Z0-9_]*)\s*[:=]/);
        if (constMatch) {
          symbols.push(
            makeSymbol(input, constMatch[1]!, "constant", i, indent, { visibility: "public" }),
          );
        }
      }
    }

    return { symbols, imports };
  }
}

function makeSymbol(
  input: ParseInput,
  name: string,
  kind: SymbolNode["kind"],
  line: number,
  column: number,
  extras: { isAsync?: boolean; signature?: string; docstring?: string; visibility?: Visibility },
): SymbolNode {
  return {
    id: symbolId(input.path, name, line),
    name,
    kind,
    fileId: input.fileId,
    span: { start: { line, column }, end: { line, column: column + name.length } },
    visibility: extras.visibility ?? "public",
    signature: extras.signature,
    docstring: extras.docstring,
    isAsync: extras.isAsync,
    tags: [],
  };
}

/** Python privacy convention: leading underscore = private (dunders are API). */
function visibilityOf(name: string, isMethod: boolean): Visibility {
  const isDunder = name.startsWith("__") && name.endsWith("__");
  if (!isDunder && name.startsWith("_")) return "private";
  return isMethod ? "public" : "public";
}

/** Reconstruct a single-line signature, joining a multi-line parameter list. */
function signatureFrom(lines: string[], start: number, isAsync: boolean): string {
  let text = lines[start]!.trim();
  let depth = countParens(text);
  let i = start;
  while (depth > 0 && i + 1 < lines.length) {
    i++;
    text += " " + lines[i]!.trim();
    depth += countParens(lines[i]!);
  }
  const sig = text
    .replace(/^(?:async\s+)?def\s+/, "")
    .replace(/:\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return isAsync ? `async ${sig}` : sig;
}

function countParens(text: string): number {
  let depth = 0;
  for (const ch of text) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
  }
  return depth;
}

/** Capture a triple-quoted docstring starting at/after `from`. */
function docstringAt(lines: string[], from: number): string | undefined {
  for (let i = from; i < Math.min(from + 2, lines.length); i++) {
    const t = lines[i]!.trim();
    if (t.length === 0) continue;
    const m = t.match(/^(?:[rRbBuU]{0,2})("""|''')/);
    if (!m) return undefined;
    const quote = m[1]!;
    const rest = t.slice(t.indexOf(quote) + 3);
    // Single-line docstring.
    const endIdx = rest.indexOf(quote);
    if (endIdx >= 0) return rest.slice(0, endIdx).trim() || undefined;
    // Multi-line: read until the closing triple quote.
    const buf = [rest];
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]!;
      const close = line.indexOf(quote);
      if (close >= 0) {
        buf.push(line.slice(0, close));
        return buf.join("\n").trim() || undefined;
      }
      buf.push(line);
    }
    return buf.join("\n").trim() || undefined;
  }
  return undefined;
}

/**
 * Parse import statements into RawImports. Relative imports (leading dots) are
 * rewritten to `./…` path specifiers the graph resolver understands; absolute
 * (dotted) imports are recorded as external module specifiers.
 */
function parseImport(
  trimmed: string,
  input: ParseInput,
  line: number,
  column: number,
): RawImport[] | undefined {
  const span = { start: { line, column }, end: { line, column: trimmed.length } };

  // `import a`, `import a.b as c, d`
  const importMatch = trimmed.match(/^import\s+(.+)$/);
  if (importMatch && !trimmed.startsWith("from ")) {
    return importMatch[1]!.split(",").map((part) => {
      const [mod, alias] = part.trim().split(/\s+as\s+/);
      const top = mod!.split(".")[0]!;
      return {
        fromFileId: input.fileId,
        fromPath: input.path,
        specifier: top,
        names: [{ imported: mod!, local: alias ?? top }],
        isTypeOnly: false,
        span,
      };
    });
  }

  // `from x import a, b` / `from .x import a` / `from . import a`
  const fromMatch = trimmed.match(/^from\s+(\.*)([A-Za-z0-9_.]*)\s+import\s+(.+)$/);
  if (fromMatch) {
    const dots = fromMatch[1]!;
    const modPath = fromMatch[2]!;
    const namesRaw = fromMatch[3]!.replace(/[()]/g, "");
    const names = namesRaw.split(",").map((n) => {
      const [imported, local] = n.trim().split(/\s+as\s+/);
      return { imported: imported!.trim(), local: (local ?? imported!).trim() };
    });

    const kept = names.filter((n) => n.imported !== "*");
    if (dots.length > 0) {
      // Relative: `.` = current dir, `..` = parent, `...` = grandparent, …
      const prefix = dots.length === 1 ? "./" : "../".repeat(dots.length - 1);
      if (modPath) {
        return [
          {
            fromFileId: input.fileId,
            fromPath: input.path,
            specifier: prefix + modPath.replace(/\./g, "/"),
            names: kept,
            isTypeOnly: false,
            span,
          },
        ];
      }
      // `from . import a, b` — each name is a submodule of the package.
      return kept.map((n) => ({
        fromFileId: input.fileId,
        fromPath: input.path,
        specifier: prefix + n.imported,
        names: [n],
        isTypeOnly: false,
        span,
      }));
    }

    return [
      {
        fromFileId: input.fileId,
        fromPath: input.path,
        specifier: modPath.split(".")[0]!, // absolute → external top package
        names: kept,
        isTypeOnly: false,
        span,
      },
    ];
  }

  return undefined;
}
