import { NullProvider } from "@repolens/llm";
import { emptyRepoGraph, fileId, symbolId, type RepoGraph } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import { repoGraphToChunks } from "./chunk.js";
import { SearchIndex } from "./index-store.js";
import { answerQuestion } from "./rag.js";

function graph(): RepoGraph {
  const g = emptyRepoGraph("/repo", "demo");
  g.files = [
    { id: fileId("src/auth.ts"), path: "src/auth.ts", language: "typescript", role: "source", loc: 5, bytes: 1, hash: "h" },
    { id: fileId("src/chart.ts"), path: "src/chart.ts", language: "typescript", role: "source", loc: 5, bytes: 1, hash: "h" },
  ];
  const mk = (path: string, name: string, doc: string) => ({
    id: symbolId(path, name, 1),
    name,
    kind: "function" as const,
    fileId: fileId(path),
    span: { start: { line: 1, column: 0 }, end: { line: 2, column: 0 } },
    visibility: "public" as const,
    docstring: doc,
    tags: [],
  });
  g.symbols = [
    mk("src/auth.ts", "login", "Authenticate a user with email and password and start a session."),
    mk("src/chart.ts", "renderRevenueChart", "Render a bar chart of quarterly revenue."),
  ];
  return g;
}

describe("repoGraphToChunks", () => {
  it("creates citable chunks from symbols", () => {
    const chunks = repoGraphToChunks(graph());
    const login = chunks.find((c) => c.title === "login");
    expect(login?.kind).toBe("symbol");
    expect(login?.ref.path).toBe("src/auth.ts");
  });
});

describe("SearchIndex", () => {
  it("retrieves the most relevant symbol for a natural-language query", async () => {
    const index = await SearchIndex.build(graph());
    const results = await index.search("how does user authentication work", 3);
    expect(results[0]?.chunk.title).toBe("login");
  });
});

describe("answerQuestion (offline)", () => {
  it("returns retrieved excerpts and sources without a model", async () => {
    const index = await SearchIndex.build(graph());
    const answer = await answerQuestion("where is login handled?", index, new NullProvider());
    expect(answer.usedModel).toBe(false);
    expect(answer.sources.length).toBeGreaterThan(0);
    expect(answer.sources[0]?.title).toBe("login");
    expect(answer.answer).toContain("login");
  });
});
