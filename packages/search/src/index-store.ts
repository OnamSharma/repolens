import {
  HashingEmbedder,
  MemoryVectorStore,
  tokenize,
  type Embedder,
} from "@repolens/embeddings";
import type { LLMProvider } from "@repolens/llm";
import type { RepoGraph } from "@repolens/shared";
import { repoGraphToChunks, type Chunk } from "./chunk.js";

export interface SearchResult {
  chunk: Chunk;
  score: number;
  vectorScore: number;
  lexicalScore: number;
}

/** Adapt an LLM provider's embeddings endpoint to the {@link Embedder} shape. */
export function embedderFromProvider(provider: LLMProvider): Embedder | undefined {
  if (!provider.embed) return undefined;
  const embed = provider.embed.bind(provider);
  return { id: `provider:${provider.id}`, dimensions: 0, embed: (texts) => embed(texts) };
}

/**
 * A hybrid search index over the RepoGraph: dense vectors (semantic) blended
 * with lexical token overlap (exact identifier matches). Works offline with the
 * hashing embedder; upgrades transparently when a real embedding model is
 * supplied.
 */
export class SearchIndex {
  private constructor(
    private readonly store: MemoryVectorStore<Chunk>,
    private readonly embedder: Embedder,
    private readonly tokens: Map<string, Set<string>>,
  ) {}

  get size(): number {
    return this.store.size;
  }

  /** Build an index from a graph. Falls back to the offline embedder. */
  static async build(graph: RepoGraph, embedder?: Embedder): Promise<SearchIndex> {
    const emb = embedder ?? new HashingEmbedder();
    const chunks = repoGraphToChunks(graph);
    const store = new MemoryVectorStore<Chunk>();
    const tokens = new Map<string, Set<string>>();

    if (chunks.length > 0) {
      const vectors = await emb.embed(chunks.map((c) => `${c.title}\n${c.text}`));
      store.add(
        chunks.map((chunk, i) => ({ id: chunk.id, vector: vectors[i]!, metadata: chunk })),
      );
      for (const chunk of chunks) {
        tokens.set(chunk.id, new Set(tokenize(`${chunk.title} ${chunk.text}`)));
      }
    }
    return new SearchIndex(store, emb, tokens);
  }

  async search(query: string, k = 8): Promise<SearchResult[]> {
    if (this.store.size === 0) return [];
    const [queryVec] = await this.embedder.embed([query]);
    const queryTokens = new Set(tokenize(query));

    // Over-fetch on the vector side, then re-rank with lexical overlap.
    const candidates = this.store.search(queryVec!, Math.max(k * 4, 20));
    const results: SearchResult[] = candidates.map((hit) => {
      const lexical = this.lexicalScore(queryTokens, this.tokens.get(hit.id));
      return {
        chunk: hit.metadata,
        vectorScore: hit.score,
        lexicalScore: lexical,
        score: 0.7 * hit.score + 0.3 * lexical,
      };
    });
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, k);
  }

  private lexicalScore(query: Set<string>, chunk: Set<string> | undefined): number {
    if (!chunk || query.size === 0) return 0;
    let overlap = 0;
    for (const t of query) if (chunk.has(t)) overlap++;
    return overlap / query.size;
  }
}
