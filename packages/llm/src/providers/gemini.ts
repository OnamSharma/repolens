import { postJson } from "../http.js";
import type { ChatMessage, ChatOptions, LLMProvider } from "../types.js";

interface GenerateResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}
interface EmbedResponse {
  embedding: { values: number[] };
}

/** Google Gemini provider (generativelanguage API), with embeddings support. */
export class GeminiProvider implements LLMProvider {
  readonly id = "gemini";
  readonly defaultModel: string;
  private readonly apiKey: string;
  private readonly baseUrl = "https://generativelanguage.googleapis.com/v1beta";

  constructor(config: { apiKey: string; model?: string }) {
    this.apiKey = config.apiKey;
    this.defaultModel = config.model ?? "gemini-1.5-flash";
    this.embed = this.embedImpl.bind(this);
  }

  async isAvailable(): Promise<boolean> {
    return this.apiKey.length > 0;
  }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

    const model = options.model ?? this.defaultModel;
    const data = await postJson<GenerateResponse>(
      `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`,
      {
        contents,
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        generationConfig: { temperature: options.temperature ?? 0.2 },
      },
      {},
      options.signal,
    );
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  }

  embed?: (texts: string[], options?: ChatOptions) => Promise<number[][]>;

  private async embedImpl(texts: string[], options: ChatOptions = {}): Promise<number[][]> {
    const out: number[][] = [];
    for (const text of texts) {
      const data = await postJson<EmbedResponse>(
        `${this.baseUrl}/models/text-embedding-004:embedContent?key=${this.apiKey}`,
        { content: { parts: [{ text }] } },
        {},
        options.signal,
      );
      out.push(data.embedding.values);
    }
    return out;
  }
}
