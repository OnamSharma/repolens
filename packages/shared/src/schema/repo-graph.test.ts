import { describe, expect, it } from "vitest";
import { fileId, symbolId } from "../ids.js";
import { emptyRepoGraph, parseRepoGraph, SCHEMA_VERSION } from "./repo-graph.js";

describe("RepoGraph schema", () => {
  it("creates a valid empty graph", () => {
    const g = emptyRepoGraph("/repo", "demo");
    expect(g.meta.name).toBe("demo");
    expect(g.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(g.files).toEqual([]);
    expect(g.meta.counts.files).toBe(0);
  });

  it("round-trips through JSON and re-validates", () => {
    const g = emptyRepoGraph("/repo", "demo");
    g.files.push({
      id: fileId("src/index.ts"),
      path: "src/index.ts",
      language: "typescript",
      role: "source",
      loc: 10,
      bytes: 200,
      hash: "abc",
    });
    const reparsed = parseRepoGraph(JSON.parse(JSON.stringify(g)));
    expect(reparsed.files).toHaveLength(1);
    expect(reparsed.files[0]?.path).toBe("src/index.ts");
  });

  it("rejects malformed graphs", () => {
    expect(() => parseRepoGraph({ meta: { root: 1 } })).toThrow();
  });
});

describe("deterministic ids", () => {
  it("produces stable, path-normalised ids across runs", () => {
    expect(fileId("src\\a\\b.ts")).toBe("src/a/b.ts");
    expect(symbolId("src/a.ts", "login", 12)).toBe(symbolId("src/a.ts", "login", 12));
    expect(symbolId("src/a.ts", "login", 12)).not.toBe(
      symbolId("src/a.ts", "login", 13),
    );
  });
});
