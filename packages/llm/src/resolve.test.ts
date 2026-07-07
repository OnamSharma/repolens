import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NullProvider, resolveProvider } from "./resolve.js";

const KEYS = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OPENROUTER_API_KEY"];
let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("resolveProvider", () => {
  it("defaults to local Ollama when no keys are set (local-first)", () => {
    expect(resolveProvider().id).toBe("ollama");
  });

  it("infers cloud providers from env keys with a stable precedence", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    expect(resolveProvider().id).toBe("anthropic");
    process.env.OPENAI_API_KEY = "sk-x";
    expect(resolveProvider().id).toBe("openai"); // openai wins over anthropic
  });

  it("honours an explicit provider override", () => {
    expect(resolveProvider({ provider: "gemini", apiKey: "x" }).id).toBe("gemini");
    expect(resolveProvider({ provider: "openrouter", apiKey: "x" }).id).toBe("openrouter");
  });

  it("exposes embeddings only where the provider supports them", () => {
    expect(typeof resolveProvider({ provider: "openai", apiKey: "x" }).embed).toBe("function");
    // Anthropic has no embeddings API.
    expect(resolveProvider({ provider: "anthropic", apiKey: "x" }).embed).toBeUndefined();
  });
});

describe("NullProvider", () => {
  it("is never available and throws a helpful error on chat", async () => {
    const p = new NullProvider();
    expect(await p.isAvailable()).toBe(false);
    await expect(p.chat([{ role: "user", content: "hi" }])).rejects.toThrow(/No LLM provider/);
  });
});
