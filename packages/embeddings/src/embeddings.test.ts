import { describe, expect, it } from "vitest";
import { HashingEmbedder } from "./embedder.js";
import { cosine, MemoryVectorStore } from "./store.js";
import { tokenize } from "./tokenize.js";

describe("tokenize", () => {
  it("splits camelCase and snake_case into sub-words", () => {
    expect(tokenize("getUserById")).toEqual(["getuserbyid", "get", "user", "by", "id"]);
    expect(tokenize("DATABASE_URL")).toContain("database");
  });
});

describe("HashingEmbedder", () => {
  it("produces deterministic, L2-normalized vectors", async () => {
    const emb = new HashingEmbedder(256);
    const [a, b] = await emb.embed(["user authentication login", "user authentication login"]);
    expect(a).toHaveLength(256);
    expect(cosine(a!, b!)).toBeCloseTo(1, 5);
  });

  it("ranks related text above unrelated text", async () => {
    const emb = new HashingEmbedder();
    const [query, related, unrelated] = await emb.embed([
      "authenticate user login password",
      "function login validates the user password",
      "render a chart of quarterly revenue",
    ]);
    expect(cosine(query!, related!)).toBeGreaterThan(cosine(query!, unrelated!));
  });
});

describe("MemoryVectorStore", () => {
  it("returns nearest records by cosine similarity", async () => {
    const emb = new HashingEmbedder();
    const store = new MemoryVectorStore<{ name: string }>();
    const docs = ["login and auth", "database migrations", "ui button component"];
    const vectors = await emb.embed(docs);
    store.add(docs.map((d, i) => ({ id: String(i), vector: vectors[i]!, metadata: { name: d } })));

    const [q] = await emb.embed(["how does authentication work"]);
    const hits = store.search(q!, 1);
    expect(hits[0]?.metadata.name).toBe("login and auth");
  });
});
