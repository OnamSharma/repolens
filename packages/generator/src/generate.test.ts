import { emptyRepoGraph, fileId, moduleId, type RepoGraph } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import { generateDocs } from "./generate.js";

function graph(): RepoGraph {
  const g = emptyRepoGraph("/repo", "acme-api");
  g.meta.languages = ["typescript"];
  g.meta.counts = { files: 3, symbols: 5, edges: 2, modules: 1, loc: 120 };
  g.stack.languages = ["typescript"];
  g.stack.packageManager = "pnpm";
  g.stack.frameworks = [{ name: "Express", category: "frameworks", evidence: [], confidence: 1 }];
  g.files = [
    { id: fileId("src/index.ts"), path: "src/index.ts", language: "typescript", role: "source", loc: 100, bytes: 1, hash: "h" },
  ];
  g.modules = [{ id: moduleId("src"), path: "src", name: "src", fileIds: [fileId("src/index.ts")], purpose: "Application source" }];
  g.apis = [{ id: "a1", style: "express", method: "GET", path: "/health", params: [] }];
  g.env = [{ name: "DATABASE_URL", required: true, secret: false, usedIn: ["src/index.ts"] }];
  g.findings = [
    {
      id: "f1",
      kind: "hardcoded-secret",
      severity: "critical",
      title: "AWS Access Key ID",
      description: "redacted",
      confidence: 1,
    },
  ];
  return g;
}

describe("generateDocs", () => {
  it("produces README + docs pages and a manifest", () => {
    const { files, manifest } = generateDocs(graph());
    const paths = files.map((f) => f.path);

    expect(paths).toContain("README.md");
    expect(paths).toContain("docs/ARCHITECTURE.md");
    expect(paths).toContain("docs/API.md");
    expect(paths).toContain("docs/SECURITY.md");
    expect(manifest.project).toBe("acme-api");
    expect(manifest.pages.length).toBeGreaterThan(0);
  });

  it("writes accurate, framework-aware README content", () => {
    const readme = generateDocs(graph()).files.find((f) => f.path === "README.md")!;
    expect(readme.content).toContain("# acme-api");
    expect(readme.content).toContain("Express");
    expect(readme.content).toContain("pnpm install");
    // Proper Markdown block spacing (blank line before a heading).
    expect(readme.content).toContain("\n\n## Overview");
  });

  it("renders the security report and API endpoints", () => {
    const files = generateDocs(graph()).files;
    const security = files.find((f) => f.path === "docs/SECURITY.md")!;
    const api = files.find((f) => f.path === "docs/API.md")!;
    expect(security.content).toContain("AWS Access Key ID");
    expect(security.content).toContain("critical");
    expect(api.content).toContain("/health");
    expect(api.content).toContain("GET");
  });

  it("embeds Mermaid diagrams in the architecture page", () => {
    const arch = generateDocs(graph()).files.find((f) => f.path === "docs/ARCHITECTURE.md")!;
    expect(arch.content).toContain("```mermaid");
    expect(arch.content).toContain("flowchart");
  });
});
