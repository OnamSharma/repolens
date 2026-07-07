import { emptyRepoGraph, fileId, moduleId, type DataModel, type RepoGraph } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import { architectureDiagram } from "./architecture.js";
import { classDiagram } from "./class.js";
import { moduleDependencyDiagram } from "./dependency.js";
import { erDiagram } from "./er.js";

function demoGraph(): RepoGraph {
  const g = emptyRepoGraph("/repo", "demo");
  g.files = [
    { id: fileId("src/a/x.ts"), path: "src/a/x.ts", language: "typescript", role: "source", loc: 1, bytes: 1, hash: "h" },
    { id: fileId("src/b/y.ts"), path: "src/b/y.ts", language: "typescript", role: "source", loc: 1, bytes: 1, hash: "h" },
  ];
  g.modules = [
    { id: moduleId("src/a"), path: "src/a", name: "a", fileIds: [fileId("src/a/x.ts")] },
    { id: moduleId("src/b"), path: "src/b", name: "b", fileIds: [fileId("src/b/y.ts")] },
  ];
  g.edges = [
    {
      kind: "imports",
      from: fileId("src/a/x.ts"),
      fromKind: "file",
      to: fileId("src/b/y.ts"),
      toKind: "file",
      external: false,
      weight: 3,
    },
  ];
  g.symbols = [
    {
      id: "s1",
      name: "UserService",
      kind: "class",
      fileId: fileId("src/a/x.ts"),
      span: { start: { line: 0, column: 0 }, end: { line: 1, column: 0 } },
      visibility: "public",
      tags: [],
    },
    {
      id: "s2",
      name: "UserService.find",
      kind: "method",
      fileId: fileId("src/a/x.ts"),
      span: { start: { line: 0, column: 0 }, end: { line: 1, column: 0 } },
      visibility: "public",
      tags: [],
    },
  ];
  return g;
}

describe("moduleDependencyDiagram", () => {
  it("aggregates file edges to modules with weights", () => {
    const out = moduleDependencyDiagram(demoGraph());
    expect(out).toContain("flowchart LR");
    expect(out).toContain('["src/a"]');
    expect(out).toMatch(/src_a -->\|3\| src_b/);
  });
});

describe("architectureDiagram", () => {
  it("groups modules into subgraphs by top-level directory", () => {
    const out = architectureDiagram(demoGraph());
    expect(out).toContain("flowchart TB");
    expect(out).toContain("subgraph src");
    expect(out).toContain("end");
  });
});

describe("classDiagram", () => {
  it("renders classes with their methods", () => {
    const out = classDiagram(demoGraph());
    expect(out).toContain("class UserService");
    expect(out).toContain("+find()");
  });
});

describe("erDiagram", () => {
  it("renders entities, fields and relationships", () => {
    const models: DataModel[] = [
      {
        id: "m1",
        name: "User",
        orm: "prisma",
        fields: [
          { name: "id", type: "String", nullable: false, isPrimaryKey: true, isUnique: true },
          { name: "email", type: "String", nullable: false, isPrimaryKey: false, isUnique: true },
        ],
        relations: [{ target: "Post", kind: "one-to-many", field: "posts" }],
        indexes: [],
      },
    ];
    const out = erDiagram(models);
    expect(out).toContain("erDiagram");
    expect(out).toContain("User {");
    expect(out).toContain("String id");
    expect(out).toMatch(/User \|\|--o\{ Post/);
  });
});
