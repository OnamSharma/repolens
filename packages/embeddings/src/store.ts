/** A stored vector with arbitrary metadata attached. */
export interface VectorRecord<M = Record<string, unknown>> {
  id: string;
  vector: number[];
  metadata: M;
}

export interface SearchHit<M = Record<string, unknown>> {
  id: string;
  score: number;
  metadata: M;
}

/** Vector-store abstraction — swap the in-memory impl for a real DB later. */
export interface VectorStore<M = Record<string, unknown>> {
  add(records: VectorRecord<M>[]): void;
  search(vector: number[], k: number): SearchHit<M>[];
  readonly size: number;
}

/** Cosine similarity. Assumes inputs may be un-normalized. */
export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * Brute-force in-memory vector store. Linear scan is more than fast enough for
 * the tens-of-thousands of chunks a repo produces, and keeps RepoLens free of a
 * native vector-DB dependency (local-first). The interface allows a drop-in
 * upgrade (SQLite-vec, LanceDB…) with no caller changes.
 */
export class MemoryVectorStore<M = Record<string, unknown>> implements VectorStore<M> {
  private records: VectorRecord<M>[] = [];

  add(records: VectorRecord<M>[]): void {
    this.records.push(...records);
  }

  get size(): number {
    return this.records.length;
  }

  search(vector: number[], k: number): SearchHit<M>[] {
    const scored = this.records.map((r) => ({
      id: r.id,
      score: cosine(vector, r.vector),
      metadata: r.metadata,
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(0, k));
  }

  /** Serialize for on-disk caching between runs. */
  toJSON(): VectorRecord<M>[] {
    return this.records;
  }

  static from<M>(records: VectorRecord<M>[]): MemoryVectorStore<M> {
    const store = new MemoryVectorStore<M>();
    store.add(records);
    return store;
  }
}
