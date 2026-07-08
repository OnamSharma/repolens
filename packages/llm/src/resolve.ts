import { AnthropicProvider } from "./providers/anthropic.js";
import { GeminiProvider } from "./providers/gemini.js";
import { OllamaProvider } from "./providers/ollama.js";
import { OpenAICompatibleProvider } from "./providers/openai-compatible.js";
import type { ChatMessage, LLMProvider, ProviderConfig } from "./types.js";

/**
 * A no-op provider used when nothing is configured/available. Keeps callers
 * simple: they can always hold an `LLMProvider`, check `isAvailable()`, and get
 * a clear message instead of a crash when offline.
 */
export class NullProvider implements LLMProvider {
  readonly id = "none";
  readonly defaultModel = "none";
  async isAvailable(): Promise<boolean> {
    return false;
  }
  async chat(_messages: ChatMessage[]): Promise<string> {
    throw new Error(
      "No LLM provider available. Start Ollama (https://ollama.com) or set an API key (OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY).",
    );
  }
}

/**
 * Resolve a provider. Explicit config wins; otherwise infer from the
 * environment with a local-first bias — cloud keys are used when present, but
 * the default with no config is local Ollama (private, free, zero-setup).
 */
export function resolveProvider(config: ProviderConfig = {}): LLMProvider {
  const choice = config.provider ?? inferFromEnv();

  switch (choice) {
    case "openai":
      return new OpenAICompatibleProvider({
        id: "openai",
        baseUrl: config.baseUrl ?? "https://api.openai.com/v1",
        apiKey: config.apiKey ?? process.env.OPENAI_API_KEY ?? "",
        defaultModel: config.model ?? "gpt-4o-mini",
        supportsEmbeddings: true,
      });
    case "openrouter":
      return new OpenAICompatibleProvider({
        id: "openrouter",
        baseUrl: config.baseUrl ?? "https://openrouter.ai/api/v1",
        apiKey: config.apiKey ?? process.env.OPENROUTER_API_KEY ?? "",
        defaultModel: config.model ?? "anthropic/claude-3.5-sonnet",
        extraHeaders: { "HTTP-Referer": "https://github.com/OnamSharma/repolens", "X-Title": "RepoLens" },
      });
    case "anthropic":
      return new AnthropicProvider({
        apiKey: config.apiKey ?? process.env.ANTHROPIC_API_KEY ?? "",
        model: config.model,
        baseUrl: config.baseUrl,
      });
    case "gemini":
      return new GeminiProvider({
        apiKey:
          config.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "",
        model: config.model,
      });
    default:
      return new OllamaProvider({ baseUrl: config.baseUrl, model: config.model });
  }
}

function inferFromEnv(): ProviderConfig["provider"] {
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) return "gemini";
  if (process.env.OPENROUTER_API_KEY) return "openrouter";
  return "ollama";
}
