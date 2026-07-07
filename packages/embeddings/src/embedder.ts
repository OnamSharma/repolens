import { tokenize } from "./tokenize.js";

/** An embedder turns text into fixed-length vectors. */
export interface Embedder {
  readonly id: string;
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

function hash(token: string): number {
  // FNV-1a — fast, stable, good spread for feature hashing.
  let h = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function l2normalize(vec: number[]): void {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum);
  if (norm === 0) return;
  for (let i = 0; i < vec.length; i++) vec[i]! /= norm;
}

/**
 * Deterministic, dependency-free embedder using the hashing trick over
 * sublinear term frequencies. It needs no model and no network, so semantic-ish
 * search works fully offline — the local-first default. When a real embedding
 * model is available (Ollama/OpenAI), the search layer swaps this out for
 * higher quality, but the interface and offline guarantee stay identical.
 */
export class HashingEmbedder implements Embedder {
  readonly id = "hashing";
  readonly dimensions: number;

  constructor(dimensions = 512) {
    this.dimensions = dimensions;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.embedOne(t));
  }

  private embedOne(text: string): number[] {
    const vec = new Array<number>(this.dimensions).fill(0);
    const counts = new Map<string, number>();
    for (const tok of tokenize(text)) counts.set(tok, (counts.get(tok) ?? 0) + 1);
    for (const [tok, count] of counts) {
      const idx = hash(tok) % this.dimensions;
      // Signed hashing reduces collisions cancelling in the wrong direction.
      const sign = (hash(tok + "#") & 1) === 0 ? 1 : -1;
      vec[idx]! += sign * (1 + Math.log(count));
    }
    l2normalize(vec);
    return vec;
  }
}
