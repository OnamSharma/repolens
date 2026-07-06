import { symbolId, type Language, type SymbolNode, type Visibility } from "@repolens/shared";
import ts from "typescript";
import type { LanguageParser, ParsedFile, ParseInput, RawImport } from "../types.js";

/**
 * TypeScript / JavaScript parser built on the TypeScript Compiler API.
 *
 * We parse a single file in isolation (no type-checker / program) so the parser
 * stays pure and cheap — perfect for running across worker threads. That means
 * we get syntax, not full type resolution; cross-file resolution is the graph
 * package's job. This trade keeps 10k-file repos fast.
 */
export class TypeScriptParser implements LanguageParser {
  readonly id = "typescript";
  readonly languages: readonly Language[] = ["typescript", "tsx", "javascript", "jsx"];

  parse(input: ParseInput): ParsedFile {
    const source = ts.createSourceFile(
      input.path,
      input.content,
      ts.ScriptTarget.Latest,
      /* setParentNodes */ true,
      scriptKind(input.language),
    );

    const symbols: SymbolNode[] = [];
    const imports: RawImport[] = [];
    const isJsxFile = input.language === "tsx" || input.language === "jsx";

    for (const stmt of source.statements) {
      collectImports(stmt, source, input, imports);
      collectSymbols(stmt, source, input, isJsxFile, symbols);
    }

    return { symbols, imports };
  }
}

function scriptKind(language: Language): ts.ScriptKind {
  switch (language) {
    case "tsx":
      return ts.ScriptKind.TSX;
    case "jsx":
      return ts.ScriptKind.JSX;
    case "javascript":
      return ts.ScriptKind.JS;
    default:
      return ts.ScriptKind.TS;
  }
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

function collectImports(
  node: ts.Node,
  source: ts.SourceFile,
  input: ParseInput,
  out: RawImport[],
): void {
  // `import ... from "x"`
  if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
    const names: RawImport["names"] = [];
    const clause = node.importClause;
    if (clause?.name) names.push({ imported: "default", local: clause.name.text });
    const bindings = clause?.namedBindings;
    if (bindings) {
      if (ts.isNamespaceImport(bindings)) {
        names.push({ imported: "*", local: bindings.name.text });
      } else {
        for (const el of bindings.elements) {
          names.push({
            imported: (el.propertyName ?? el.name).text,
            local: el.name.text,
          });
        }
      }
    }
    out.push(makeImport(input, source, node, node.moduleSpecifier.text, names, clause?.isTypeOnly ?? false));
    return;
  }

  // `export ... from "x"` (re-export)
  if (
    ts.isExportDeclaration(node) &&
    node.moduleSpecifier &&
    ts.isStringLiteral(node.moduleSpecifier)
  ) {
    const names: RawImport["names"] = [];
    if (node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const el of node.exportClause.elements) {
        names.push({ imported: (el.propertyName ?? el.name).text, local: el.name.text });
      }
    }
    out.push(
      makeImport(input, source, node, node.moduleSpecifier.text, names, node.isTypeOnly),
    );
    return;
  }

  // `const x = require("y")` (CommonJS)
  if (ts.isVariableStatement(node)) {
    for (const decl of node.declarationList.declarations) {
      const spec = requireSpecifier(decl.initializer);
      if (spec) {
        const local = ts.isIdentifier(decl.name) ? decl.name.text : "default";
        out.push(makeImport(input, source, node, spec, [{ imported: "*", local }], false));
      }
    }
  }
}

function requireSpecifier(expr: ts.Expression | undefined): string | undefined {
  if (
    expr &&
    ts.isCallExpression(expr) &&
    ts.isIdentifier(expr.expression) &&
    expr.expression.text === "require" &&
    expr.arguments.length === 1 &&
    expr.arguments[0] &&
    ts.isStringLiteral(expr.arguments[0])
  ) {
    return expr.arguments[0].text;
  }
  return undefined;
}

function makeImport(
  input: ParseInput,
  source: ts.SourceFile,
  node: ts.Node,
  specifier: string,
  names: RawImport["names"],
  isTypeOnly: boolean,
): RawImport {
  return {
    fromFileId: input.fileId,
    fromPath: input.path,
    specifier,
    names,
    isTypeOnly,
    span: spanOf(node, source),
  };
}

// ---------------------------------------------------------------------------
// Symbols
// ---------------------------------------------------------------------------

function collectSymbols(
  node: ts.Node,
  source: ts.SourceFile,
  input: ParseInput,
  isJsxFile: boolean,
  out: SymbolNode[],
): void {
  if (ts.isFunctionDeclaration(node) && node.name) {
    out.push(
      makeSymbol(input, source, node, node.name.text, classifyFn(node.name.text, node, isJsxFile), {
        signature: functionSignature(node, source),
        isAsync: hasModifier(node, ts.SyntaxKind.AsyncKeyword),
      }),
    );
    return;
  }

  if (ts.isClassDeclaration(node) && node.name) {
    const sym = makeSymbol(input, source, node, node.name.text, "class", {});
    out.push(sym);
    // Public methods become their own symbols (feed the call graph later).
    for (const member of node.members) {
      if (ts.isMethodDeclaration(member) && member.name && ts.isIdentifier(member.name)) {
        out.push(
          makeSymbol(input, source, member, `${node.name.text}.${member.name.text}`, "method", {
            signature: functionSignature(member, source),
            isAsync: hasModifier(member, ts.SyntaxKind.AsyncKeyword),
            forceVisibility: "public",
          }),
        );
      }
    }
    return;
  }

  if (ts.isInterfaceDeclaration(node)) {
    out.push(makeSymbol(input, source, node, node.name.text, "interface", {}));
    return;
  }
  if (ts.isTypeAliasDeclaration(node)) {
    out.push(makeSymbol(input, source, node, node.name.text, "type", {}));
    return;
  }
  if (ts.isEnumDeclaration(node)) {
    out.push(makeSymbol(input, source, node, node.name.text, "enum", {}));
    return;
  }

  // `const foo = () => {}`, `const Button = () => <div/>`, plain constants.
  if (ts.isVariableStatement(node)) {
    const isConst = (node.declarationList.flags & ts.NodeFlags.Const) !== 0;
    for (const decl of node.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name)) continue;
      if (requireSpecifier(decl.initializer)) continue; // handled as import
      const name = decl.name.text;
      const init = decl.initializer;
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        out.push(
          makeSymbol(input, source, node, name, classifyFn(name, init, isJsxFile), {
            signature: functionSignature(init, source, name),
            isAsync: hasModifier(init, ts.SyntaxKind.AsyncKeyword),
          }),
        );
      } else {
        out.push(makeSymbol(input, source, node, name, isConst ? "constant" : "variable", {}));
      }
    }
  }
}

interface SymbolExtras {
  signature?: string;
  isAsync?: boolean;
  forceVisibility?: Visibility;
}

function makeSymbol(
  input: ParseInput,
  source: ts.SourceFile,
  node: ts.Node,
  name: string,
  kind: SymbolNode["kind"],
  extras: SymbolExtras,
): SymbolNode {
  const start = source.getLineAndCharacterOfPosition(node.getStart(source));
  return {
    id: symbolId(input.path, name, start.line),
    name,
    kind,
    fileId: input.fileId,
    span: spanOf(node, source),
    visibility: extras.forceVisibility ?? visibilityOf(node),
    signature: extras.signature,
    docstring: docstringOf(node, source),
    isAsync: extras.isAsync,
    tags: [],
  };
}

/** React-aware classification: PascalCase → component, `useX` → hook. */
function classifyFn(
  name: string,
  node: ts.Node,
  isJsxFile: boolean,
): SymbolNode["kind"] {
  if (/^use[A-Z0-9]/.test(name)) return "hook";
  if (/^[A-Z]/.test(name) && (isJsxFile || returnsJsx(node))) return "component";
  return "function";
}

function returnsJsx(node: ts.Node): boolean {
  let found = false;
  const visit = (n: ts.Node): void => {
    if (found) return;
    if (
      ts.isJsxElement(n) ||
      ts.isJsxSelfClosingElement(n) ||
      ts.isJsxFragment(n)
    ) {
      found = true;
      return;
    }
    // Don't descend into nested function bodies — their JSX isn't ours.
    if (n !== node && (ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n))) {
      return;
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(node, visit);
  return found;
}

// ---------------------------------------------------------------------------
// Node helpers
// ---------------------------------------------------------------------------

function spanOf(node: ts.Node, source: ts.SourceFile): SymbolNode["span"] {
  const start = source.getLineAndCharacterOfPosition(node.getStart(source));
  const end = source.getLineAndCharacterOfPosition(node.getEnd());
  return {
    start: { line: start.line, column: start.character },
    end: { line: end.line, column: end.character },
  };
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  return ts.getModifiers(node)?.some((m) => m.kind === kind) ?? false;
}

function visibilityOf(node: ts.Node): Visibility {
  if (!ts.canHaveModifiers(node)) return "private";
  const mods = ts.getModifiers(node);
  const exported = mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false;
  const isDefault = mods?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword) ?? false;
  if (isDefault) return "default-export";
  return exported ? "public" : "private";
}

function docstringOf(node: ts.Node, source: ts.SourceFile): string | undefined {
  const text = source.getFullText();
  const ranges = ts.getLeadingCommentRanges(text, node.getFullStart());
  if (!ranges || ranges.length === 0) return undefined;
  const last = ranges[ranges.length - 1];
  if (!last) return undefined;
  const raw = text.slice(last.pos, last.end).trim();
  const cleaned = raw
    .replace(/^\/\*\*?/, "")
    .replace(/\*\/$/, "")
    .replace(/^[ \t]*\*[ \t]?/gm, "")
    .replace(/^\/\/[ \t]?/gm, "")
    .trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function functionSignature(
  node: ts.FunctionLikeDeclarationBase,
  source: ts.SourceFile,
  nameOverride?: string,
): string {
  const name =
    nameOverride ?? (node.name && ts.isIdentifier(node.name) ? node.name.text : "");
  const params = node.parameters.map((p) => p.getText(source)).join(", ");
  const ret = node.type ? `: ${node.type.getText(source)}` : "";
  const asyncKw = hasModifier(node, ts.SyntaxKind.AsyncKeyword) ? "async " : "";
  return `${asyncKw}${name}(${params})${ret}`.trim();
}
