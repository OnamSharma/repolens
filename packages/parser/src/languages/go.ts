import { symbolId, type Language, type SymbolNode, type Visibility } from "@repolens/shared";
import type { LanguageParser, ParsedFile, ParseInput, RawImport } from "../types.js";

/**
 * Pure-TypeScript Go parser (no native Tree-sitter). Line-based, tracking Go's
 * grouped declaration blocks (`import (…)`, `type (…)`, `const (…)`, `var (…)`).
 *
 * Extracts functions, methods (with their receiver), structs, interfaces, type
 * aliases, constants and variables, their doc comments and signatures, plus
 * imports. Go's capitalisation rule gives visibility for free: an exported
 * identifier starts with an uppercase letter.
 */
export class GoParser implements LanguageParser {
  readonly id = "go";
  readonly languages: readonly Language[] = ["go"];

  parse(input: ParseInput): ParsedFile {
    const symbols: SymbolNode[] = [];
    const imports: RawImport[] = [];
    const lines = input.content.split("\n");

    let inImport = false;
    let block: "type" | "const" | "var" | null = null;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i]!;
      const line = raw.trim();
      if (line.length === 0 || line.startsWith("//")) continue;
      const col = raw.length - raw.trimStart().length;

      // --- grouped blocks -------------------------------------------------
      if (inImport) {
        if (line.startsWith(")")) inImport = false;
        else addImport(line, input, i, col, imports);
        continue;
      }
      if (block) {
        if (line.startsWith(")")) block = null;
        else {
          const sym = blockMember(block, line, input, lines, i, col);
          if (sym) symbols.push(sym);
        }
        continue;
      }

      if (/^import\s*\($/.test(line)) {
        inImport = true;
        continue;
      }
      if (/^import\s+/.test(line)) {
        addImport(line.replace(/^import\s+/, ""), input, i, col, imports);
        continue;
      }
      if (/^type\s*\($/.test(line)) {
        block = "type";
        continue;
      }
      if (/^const\s*\($/.test(line)) {
        block = "const";
        continue;
      }
      if (/^var\s*\($/.test(line)) {
        block = "var";
        continue;
      }

      // --- declarations ---------------------------------------------------
      const method = line.match(/^func\s+\(\s*\w+\s+\*?([A-Za-z_]\w*)\s*\)\s+([A-Za-z_]\w*)\s*\(/);
      if (method) {
        const name = `${method[1]}.${method[2]}`;
        symbols.push(mkSymbol(input, name, "method", i, col, lines, { signature: goSignature(line) }));
        continue;
      }
      const fn = line.match(/^func\s+([A-Za-z_]\w*)\s*\(/);
      if (fn) {
        symbols.push(mkSymbol(input, fn[1]!, "function", i, col, lines, { signature: goSignature(line) }));
        continue;
      }
      const typeDecl = line.match(/^type\s+([A-Za-z_]\w*)\s+(struct|interface)\b/);
      if (typeDecl) {
        symbols.push(mkSymbol(input, typeDecl[1]!, typeDecl[2] === "interface" ? "interface" : "class", i, col, lines, {}));
        continue;
      }
      const typeAlias = line.match(/^type\s+([A-Za-z_]\w*)\s+\S/);
      if (typeAlias) {
        symbols.push(mkSymbol(input, typeAlias[1]!, "type", i, col, lines, {}));
        continue;
      }
      const single = line.match(/^(const|var)\s+([A-Za-z_]\w*)/);
      if (single) {
        symbols.push(
          mkSymbol(input, single[2]!, single[1] === "const" ? "constant" : "variable", i, col, lines, {}),
        );
      }
    }

    return { symbols, imports };
  }
}

function mkSymbol(
  input: ParseInput,
  name: string,
  kind: SymbolNode["kind"],
  line: number,
  column: number,
  lines: string[],
  extras: { signature?: string },
): SymbolNode {
  return {
    id: symbolId(input.path, name, line),
    name,
    kind,
    fileId: input.fileId,
    span: { start: { line, column }, end: { line, column: column + name.length } },
    // Exported when the (last, for methods) identifier starts uppercase.
    visibility: visibilityOf(name),
    signature: extras.signature,
    docstring: leadingDoc(lines, line),
    tags: [],
  };
}

function visibilityOf(name: string): Visibility {
  const last = name.includes(".") ? name.slice(name.indexOf(".") + 1) : name;
  return /^[A-Z]/.test(last) ? "public" : "private";
}

/** Reconstruct a compact signature from a `func` line (up to the body brace). */
function goSignature(line: string): string {
  return line
    .replace(/^func\s+/, "")
    .replace(/\s*\{?\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Collect the consecutive `//` comment lines directly above a declaration. */
function leadingDoc(lines: string[], index: number): string | undefined {
  const buf: string[] = [];
  for (let i = index - 1; i >= 0; i--) {
    const t = lines[i]!.trim();
    if (t.startsWith("//")) buf.unshift(t.replace(/^\/\/\s?/, ""));
    else break;
  }
  const doc = buf.join("\n").trim();
  return doc.length > 0 ? doc : undefined;
}

/** A member line inside a `type (…)` / `const (…)` / `var (…)` block. */
function blockMember(
  block: "type" | "const" | "var",
  line: string,
  input: ParseInput,
  lines: string[],
  i: number,
  col: number,
): SymbolNode | undefined {
  const m = line.match(/^([A-Za-z_]\w*)/);
  if (!m) return undefined;
  const name = m[1]!;
  if (block === "type") {
    const kind = /\binterface\b/.test(line) ? "interface" : /\bstruct\b/.test(line) ? "class" : "type";
    return mkSymbol(input, name, kind, i, col, lines, {});
  }
  return mkSymbol(input, name, block === "const" ? "constant" : "variable", i, col, lines, {});
}

/** Parse an import line (`"path"`, `alias "path"`, `_ "path"`, `. "path"`). */
function addImport(
  line: string,
  input: ParseInput,
  lineNo: number,
  col: number,
  out: RawImport[],
): void {
  const m = line.match(/^(?:([A-Za-z_.]\w*|_|\.)\s+)?"([^"]+)"/);
  if (!m) return;
  const path = m[2]!;
  const alias = m[1];
  const local = alias && alias !== "_" && alias !== "." ? alias : path.split("/").pop() || path;
  out.push({
    fromFileId: input.fileId,
    fromPath: input.path,
    specifier: path,
    names: [{ imported: path, local }],
    isTypeOnly: false,
    span: { start: { line: lineNo, column: col }, end: { line: lineNo, column: col + line.length } },
  });
}
