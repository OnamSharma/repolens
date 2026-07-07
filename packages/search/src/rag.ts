import type { ChatMessage, LLMProvider } from "@repolens/llm";
import type { Chunk } from "./chunk.js";
import type { SearchIndex, SearchResult } from "./index-store.js";

export interface RepoAnswer {
  answer: string;
  sources: Chunk[];
  /** True when the answer came from an LLM; false when offline (excerpts only). */
  usedModel: boolean;
  /** Set when a provider was available but failed (e.g. model not pulled). */
  warning?: string;
}

const SYSTEM_PROMPT = `You are RepoLens, a senior engineer explaining a codebase.
Answer the user's question using ONLY the provided context about the repository.
Be concise and technical. Explain intent and architecture, not just syntax.
Always cite the files you drew from as \`path\`. If the context is insufficient,
say so plainly rather than guessing.`;

function buildContext(results: SearchResult[]): string {
  return results
    .map((r, i) => {
      const loc = r.chunk.ref.path
        ? ` [${r.chunk.ref.path}${r.chunk.ref.line !== undefined ? `:${r.chunk.ref.line + 1}` : ""}]`
        : "";
      return `[${i + 1}] (${r.chunk.kind}) ${r.chunk.title}${loc}\n${r.chunk.text}`;
    })
    .join("\n\n");
}

/**
 * Answer a question about the repository using retrieval-augmented generation.
 * Retrieval is deterministic and always runs; the LLM only *narrates* the
 * retrieved facts. When no provider is available, we still return the top
 * matching excerpts — so `ask` is useful even fully offline.
 */
export async function answerQuestion(
  question: string,
  index: SearchIndex,
  provider: LLMProvider,
  options: { k?: number; signal?: AbortSignal } = {},
): Promise<RepoAnswer> {
  const results = await index.search(question, options.k ?? 8);
  const sources = results.map((r) => r.chunk);

  if (results.length === 0) {
    return { answer: "I couldn't find anything relevant in this repository.", sources, usedModel: false };
  }

  const available = await provider.isAvailable();
  if (!available) {
    return { answer: offlineAnswer(results), sources, usedModel: false };
  }

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Question: ${question}\n\nRepository context:\n${buildContext(results)}`,
    },
  ];

  // A live daemon can still fail a call (e.g. the model isn't pulled). Never
  // crash `ask` for that — fall back to the deterministic excerpt answer.
  try {
    const answer = await provider.chat(messages, { signal: options.signal, temperature: 0.2 });
    return { answer: answer.trim(), sources, usedModel: true };
  } catch (err) {
    return {
      answer: offlineAnswer(results),
      sources,
      usedModel: false,
      warning: err instanceof Error ? err.message : String(err),
    };
  }
}

/** A readable "here's what I found" fallback when no model is available. */
function offlineAnswer(results: SearchResult[]): string {
  const lines = [
    "No language model is available, so here are the most relevant parts of the repository:",
    "",
  ];
  for (const r of results.slice(0, 6)) {
    const loc = r.chunk.ref.path ? ` — ${r.chunk.ref.path}` : "";
    lines.push(`• ${r.chunk.title}${loc}`);
  }
  lines.push("", "Start Ollama or set an API key for a synthesised answer.");
  return lines.join("\n");
}
