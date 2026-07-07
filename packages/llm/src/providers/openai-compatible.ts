import { postJson } from "../http.js";
import type { ChatMessage, ChatOptions, LLMProvider } from "../types.js";

interface ChatCompletion {
  choices: Array<{ message?: { content?: string } }>;
}
interface EmbeddingResponse {
  data: Array<{ embedding: number[] }>;
}

/**
 * Provider for any OpenAI-compatible Chat Completions API — covers OpenAI itself
 * and OpenRouter (and self-hosted gateways). One implementation, configured with
 * a base URL and key, keeps the surface small.
 */
export class OpenAICompatibleProvider implements LLMProvider {
  readonly id: string;
  readonly defaultModel: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly extraHeaders: Record<string, string>;
  private readonly supportsEmbeddings: boolean;

  constructor(config: {
    id: string;
    baseUrl: string;
    apiKey: string;
    defaultModel: string;
    extraHeaders?: Record<string, string>;
    supportsEmbeddings?: boolean;
  }) {
    this.id = config.id;
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
    this.defaultModel = config.defaultModel;
    this.extraHeaders = config.extraHeaders ?? {};
    this.supportsEmbeddings = config.supportsEmbeddings ?? false;
    if (this.supportsEmbeddings) {
      this.embed = this.embedImpl.bind(this);
    }
  }

  async isAvailable(): Promise<boolean> {
    return this.apiKey.length > 0;
  }

  private headers(): Record<string, string> {
    return { authorization: `Bearer ${this.apiKey}`, ...this.extraHeaders };
  }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const data = await postJson<ChatCompletion>(
      `${this.baseUrl}/chat/completions`,
      {
        model: options.model ?? this.defaultModel,
        messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens,
      },
      this.headers(),
      options.signal,
    );
    return data.choices[0]?.message?.content ?? "";
  }

  embed?: (texts: string[], options?: ChatOptions) => Promise<number[][]>;

  private async embedImpl(texts: string[], options: ChatOptions = {}): Promise<number[][]> {
    const data = await postJson<EmbeddingResponse>(
      `${this.baseUrl}/embeddings`,
      { model: options.model ?? "text-embedding-3-small", input: texts },
      this.headers(),
      options.signal,
    );
    return data.data.map((d) => d.embedding);
  }
}
