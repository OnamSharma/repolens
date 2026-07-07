import { createDefaultAnalyzers, summarizeFindings } from "@repolens/analyzer";
import { analyze } from "@repolens/core";
import { moduleDependencyDiagram } from "@repolens/mermaid";
import { createDefaultRegistry, detectLanguage, isParsable } from "@repolens/parser";
import { fileId, type SymbolNode } from "@repolens/shared";
import * as path from "node:path";
import * as vscode from "vscode";

const registry = createDefaultRegistry();

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel("RepoLens");
  context.subscriptions.push(
    output,
    vscode.commands.registerCommand("repolens.scanRepository", () => scanRepository(output)),
    vscode.commands.registerCommand("repolens.explainFile", () => explainFile()),
    vscode.commands.registerCommand("repolens.explainSymbol", () => explainSymbol()),
    vscode.commands.registerCommand("repolens.generateDiagram", () => generateDiagram(context)),
  );
}

export function deactivate(): void {
  // Nothing to clean up — everything is registered via context.subscriptions.
}

function workspaceRoot(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

/** Parse the active editor's document into symbols (no analysis run). */
function parseActive(): { symbols: SymbolNode[]; rel: string } | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage("RepoLens: open a file first.");
    return undefined;
  }
  const root = workspaceRoot() ?? path.dirname(editor.document.uri.fsPath);
  const rel = path.relative(root, editor.document.uri.fsPath).replace(/\\/g, "/");
  const language = detectLanguage(rel);
  if (!isParsable(language)) {
    vscode.window.showInformationMessage(`RepoLens: no parser for ${language} yet.`);
    return undefined;
  }
  const { symbols } = registry.parse({
    fileId: fileId(rel),
    path: rel,
    language,
    content: editor.document.getText(),
  });
  return { symbols, rel };
}

async function scanRepository(output: vscode.OutputChannel): Promise<void> {
  const root = workspaceRoot();
  if (!root) return void vscode.window.showWarningMessage("RepoLens: open a folder first.");

  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: "RepoLens: scanning…" },
    async () => {
      const { graph, durationMs } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
      const findings = summarizeFindings(graph);
      output.clear();
      output.appendLine(`RepoLens — ${graph.meta.name}`);
      output.appendLine(
        `${graph.meta.counts.files} files · ${graph.meta.counts.symbols} symbols · ${graph.meta.counts.modules} modules · ${durationMs}ms`,
      );
      output.appendLine(`Languages: ${graph.meta.languages.join(", ") || "unknown"}`);
      const fw = graph.stack.frameworks.map((f) => f.name).join(", ");
      if (fw) output.appendLine(`Frameworks: ${fw}`);
      output.appendLine("");
      output.appendLine(
        `Findings: ${findings.total} (critical ${findings.bySeverity.critical}, high ${findings.bySeverity.high}, medium ${findings.bySeverity.medium}, low ${findings.bySeverity.low})`,
      );
      for (const f of findings.ranked.slice(0, 25)) {
        output.appendLine(`  [${f.severity}] ${f.title}${f.path ? ` — ${f.path}` : ""}`);
      }
      output.show(true);
    },
  );
}

function explainFile(): void {
  const parsed = parseActive();
  if (!parsed) return;
  const { symbols, rel } = parsed;

  const rows = symbols
    .map(
      (s) =>
        `<tr><td class="k">${s.kind}</td><td><code>${escapeHtml(s.name)}</code>${
          s.signature ? `<div class="sig">${escapeHtml(s.signature)}</div>` : ""
        }${s.docstring ? `<div class="doc">${escapeHtml(s.docstring)}</div>` : ""}</td></tr>`,
    )
    .join("");
  const body = `<h1>${escapeHtml(rel)}</h1><p>${symbols.length} symbols</p>
    <table>${rows || "<tr><td>No symbols found.</td></tr>"}</table>`;
  showWebview("RepoLens: Explain File", htmlShell(body));
}

function explainSymbol(): void {
  const editor = vscode.window.activeTextEditor;
  const parsed = parseActive();
  if (!editor || !parsed) return;
  const line = editor.selection.active.line;

  // Smallest symbol whose span covers the cursor line.
  const hit = parsed.symbols
    .filter((s) => s.span.start.line <= line && s.span.end.line >= line)
    .sort((a, b) => a.span.end.line - a.span.start.line - (b.span.end.line - b.span.start.line))[0];

  if (!hit) {
    vscode.window.showInformationMessage("RepoLens: no symbol at the cursor.");
    return;
  }
  const parts = [`${hit.kind} ${hit.name}`];
  if (hit.signature) parts.push(hit.signature);
  if (hit.docstring) parts.push(hit.docstring);
  vscode.window.showInformationMessage(parts.join("  —  "));
}

async function generateDiagram(context: vscode.ExtensionContext): Promise<void> {
  const root = workspaceRoot();
  if (!root) return void vscode.window.showWarningMessage("RepoLens: open a folder first.");

  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: "RepoLens: building diagram…" },
    async () => {
      const { graph } = await analyze({ root });
      const diagram = moduleDependencyDiagram(graph, { maxNodes: 40 });
      showWebview("RepoLens: Dependency Diagram", mermaidShell(diagram), context);
    },
  );
}

// --- webview helpers -------------------------------------------------------

function showWebview(title: string, html: string, _context?: vscode.ExtensionContext): void {
  const panel = vscode.window.createWebviewPanel(
    "repolens",
    title,
    vscode.ViewColumn.Beside,
    { enableScripts: true },
  );
  panel.webview.html = html;
}

function htmlShell(body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:var(--vscode-font-family);padding:16px;color:var(--vscode-foreground)}
    h1{font-size:18px}
    table{border-collapse:collapse;width:100%}
    td{border-top:1px solid var(--vscode-panel-border);padding:8px;vertical-align:top}
    td.k{width:110px;color:var(--vscode-descriptionForeground);text-transform:capitalize}
    code{color:var(--vscode-textLink-foreground)}
    .sig{font-family:var(--vscode-editor-font-family);opacity:.8;margin-top:4px}
    .doc{opacity:.7;margin-top:4px}
  </style></head><body>${body}</body></html>`;
}

function mermaidShell(diagram: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
    <body style="background:#0b0d12">
      <pre class="mermaid">${escapeHtml(diagram)}</pre>
      <script type="module">
        import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
        mermaid.initialize({ startOnLoad: true, theme: 'dark' });
      </script>
    </body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
