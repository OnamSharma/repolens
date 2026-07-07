import { postJson, ping } from "../http.js";
import type { ChatMessage, ChatOptions, LLMProvider } from "../types.js";

/**
 * Local Ollama provider — the zero-config, private, free default. Talks to a
 * local daemon (default http://localhost:11434); if it isn't running,
 * `isAvailable()` returns false and RepoLens degrades to offline mode.
 */
export class OllamaProvider implements LLMProvider {
  readonly id = "ollama";
  readonly defaultModel: string;
  private readonly baseUrl: string;

  constructor(options: { baseUrl?: string; model?: string } = {}) {
    this.baseUrl = (options.baseUrl ?? process.env.OLLAMA_HOST ?? "http://localhost:11434").replace(
      /\/$/,
      "",
    );
    this.defaultModel = options.model ?? process.env.OLLAMA_MODEL ?? "llama3.1";
  }

  isAvailable(): Promise<boolean> {
    return ping(`${this.baseUrl}/api/tags`);
  }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const data = await postJson<{ message?: { content?: string } }>(
      `${this.baseUrl}/api/chat`,
      {
        model: options.model ?? this.defaultModel,
        messages,
        stream: false,
        options: { temperature: options.temperature ?? 0.2 },
      },
      {},
      options.signal,
    );
    return data.message?.content ?? "";
  }

  async embed(texts: string[], options: ChatOptions = {}): Promise<number[][]> {
    const out: number[][] = [];
    for (const text of texts) {
      const data = await postJson<{ embedding: number[] }>(
        `${this.baseUrl}/api/embeddings`,
        { model: options.model ?? process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text", prompt: text },
        {},
        options.signal,
      );
      out.push(data.embedding);
    }
    return out;
  }
}
