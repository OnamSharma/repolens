import { postJson } from "../http.js";
import type { ChatMessage, ChatOptions, LLMProvider } from "../types.js";

interface MessagesResponse {
  content: Array<{ type: string; text?: string }>;
}

/**
 * Anthropic Claude provider. The Messages API takes the system prompt as a
 * top-level field (not a message), so we split it out here. Anthropic has no
 * embeddings endpoint, so `embed` is intentionally omitted — search falls back
 * to the offline embedder.
 */
export class AnthropicProvider implements LLMProvider {
  readonly id = "anthropic";
  readonly defaultModel: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(config: { apiKey: string; model?: string; baseUrl?: string }) {
    this.apiKey = config.apiKey;
    this.defaultModel = config.model ?? "claude-sonnet-5";
    this.baseUrl = (config.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "");
  }

  async isAvailable(): Promise<boolean> {
    return this.apiKey.length > 0;
  }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const turns = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role, content: m.content }));

    const data = await postJson<MessagesResponse>(
      `${this.baseUrl}/v1/messages`,
      {
        model: options.model ?? this.defaultModel,
        max_tokens: options.maxTokens ?? 1024,
        temperature: options.temperature ?? 0.2,
        system: system || undefined,
        messages: turns,
      },
      {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      options.signal,
    );
    return data.content
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("");
  }
}
