export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  /** Abort signal for cancellation/timeouts. */
  signal?: AbortSignal;
}

/**
 * A chat/embedding backend. Providers are thin `fetch` wrappers (no SDKs) so the
 * package stays tiny and works the same in Node and edge runtimes. `embed` is
 * optional — providers without an embeddings API omit it, and the search layer
 * falls back to the offline hashing embedder.
 */
export interface LLMProvider {
  readonly id: string;
  readonly defaultModel: string;
  /** Fast liveness/credentials check; never throws. */
  isAvailable(): Promise<boolean>;
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
  embed?(texts: string[], options?: ChatOptions): Promise<number[][]>;
}

export interface ProviderConfig {
  /** Force a specific provider; otherwise inferred from env. */
  provider?: "ollama" | "openai" | "anthropic" | "gemini" | "openrouter";
  apiKey?: string;
  model?: string;
  /** Override base URL (e.g. a self-hosted Ollama). */
  baseUrl?: string;
}
