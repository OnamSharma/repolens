import { fileId, type FileNode } from "@repolens/shared";
import type { RawImport } from "@repolens/parser";
import { describe, expect, it } from "vitest";
import { buildGraph } from "./build.js";
import { dependencyStats, findCircularDependencies, findUnusedFiles } from "./queries.js";
import { resolveImport } from "./resolve.js";

function file(path: string, role: FileNode["role"] = "source"): FileNode {
  return { id: fileId(path), path, language: "typescript", role, loc: 1, bytes: 1, hash: "h" };
}

function imp(from: string, specifier: string): RawImport {
  return {
    fromFileId: fileId(from),
    fromPath: from,
    specifier,
    names: [],
    isTypeOnly: false,
    span: { start: { line: 0, column: 0 }, end: { line: 0, column: 0 } },
  };
}

describe("resolveImport", () => {
  const known = new Set(["src/utils/index.ts", "src/auth.ts", "src/a.ts"]);

  it("resolves relative imports across extensions and index files", () => {
    expect(resolveImport("./auth", "src/app.ts", known).target).toBe("src/auth.ts");
    expect(resolveImport("./utils", "src/app.ts", known).target).toBe("src/utils/index.ts");
    // TS-style .js specifier resolving to a .ts file
    expect(resolveImport("./auth.js", "src/app.ts", known).target).toBe("src/auth.ts");
  });

  it("marks bare specifiers external", () => {
    const r = resolveImport("react", "src/app.ts", known);
    expect(r.external).toBe(true);
    expect(r.target).toBeUndefined();
  });
});

describe("buildGraph", () => {
  it("creates weighted import edges and computes module cohesion", () => {
    const files = [file("src/a.ts"), file("src/b.ts"), file("src/util/helpers.ts")];
    const imports = [
      imp("src/a.ts", "./b"),
      imp("src/a.ts", "./b"), // duplicate → weight 2
      imp("src/a.ts", "react"), // external
      imp("src/b.ts", "./util/helpers"),
    ];
    const { edges, modules } = buildGraph({ files, imports });

    const ab = edges.find((e) => e.from === "src/a.ts" && e.to === "src/b.ts");
    expect(ab?.weight).toBe(2);
    expect(edges.some((e) => e.external && e.to === "react")).toBe(true);

    const srcModule = modules.find((m) => m.path === "src");
    // src imports leave the module (to util) → cohesion < 1
    expect(srcModule?.cohesion).toBeLessThan(1);
  });
});

describe("findCircularDependencies", () => {
  it("detects a two-file cycle", () => {
    const files = [file("src/a.ts"), file("src/b.ts")];
    const { edges } = buildGraph({
      files,
      imports: [imp("src/a.ts", "./b"), imp("src/b.ts", "./a")],
    });
    const cycles = findCircularDependencies(edges);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.sort()).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it("returns no cycles for an acyclic graph", () => {
    const files = [file("src/a.ts"), file("src/b.ts"), file("src/c.ts")];
    const { edges } = buildGraph({
      files,
      imports: [imp("src/a.ts", "./b"), imp("src/b.ts", "./c")],
    });
    expect(findCircularDependencies(edges)).toEqual([]);
  });
});

describe("findUnusedFiles", () => {
  it("flags source files nobody imports, ignoring entry points", () => {
    const files = [file("src/index.ts"), file("src/used.ts"), file("src/orphan.ts")];
    const { edges } = buildGraph({ files, imports: [imp("src/index.ts", "./used")] });
    const unused = findUnusedFiles(files, edges);
    expect(unused.map((f) => f.path)).toEqual(["src/orphan.ts"]);
  });
});

describe("dependencyStats", () => {
  it("ranks external dependencies by importing-file count", () => {
    const files = [file("src/a.ts"), file("src/b.ts")];
    const { edges } = buildGraph({
      files,
      imports: [imp("src/a.ts", "react"), imp("src/b.ts", "react"), imp("src/a.ts", "zod")],
    });
    const stats = dependencyStats(files, edges);
    expect(stats.external[0]).toEqual({ name: "react", count: 2 });
  });
});
