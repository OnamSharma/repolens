"use client";

import { resolveProvider } from "@repolens/llm";
import { answerQuestion, SearchIndex, type Chunk } from "@repolens/search";
import { useEffect, useRef, useState } from "react";
import { graph } from "@/lib/graph";

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: Chunk[];
  offline?: boolean;
}

const SUGGESTIONS = [
  "What does this project do?",
  "How is the code structured?",
  "Where is authentication handled?",
  "What are the main entry points?",
];

export default function ChatPanel() {
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    SearchIndex.build(graph).then((idx) => active && setIndex(idx));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function ask(question: string) {
    const q = question.trim();
    if (!index || !q || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setBusy(true);
    try {
      // resolveProvider() defaults to local Ollama in the browser; if it isn't
      // reachable (or CORS blocks it) answerQuestion degrades to cited excerpts.
      const provider = resolveProvider();
      const res = await answerQuestion(q, index, provider);
      setMessages((m) => [
        ...m,
        { role: "assistant", text: res.answer, sources: res.sources, offline: !res.usedModel },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: `Something went wrong: ${String(err)}` },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[70vh] flex-col overflow-hidden rounded-2xl border border-border bg-panel/40">
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="text-3xl">💬</div>
            <p className="mt-3 max-w-md text-sm text-muted">
              Ask anything about <span className="text-text">{graph.meta.name}</span>. Retrieval
              runs in your browser; answers cite the files they came from.
            </p>
            <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  disabled={!index}
                  className="chip transition-colors hover:border-accent disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={
                m.role === "user"
                  ? "max-w-[80%] rounded-2xl rounded-br-sm bg-accent/15 px-4 py-2.5 text-sm text-text"
                  : "max-w-[85%] rounded-2xl rounded-bl-sm border border-border bg-panel px-4 py-3 text-sm"
              }
            >
              <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
              {m.role === "assistant" && m.offline && (
                <div className="mt-2 text-[11px] text-muted">
                  Offline — showing retrieved code. Run a local model (Ollama) for a synthesised
                  answer.
                </div>
              )}
              {m.sources && m.sources.length > 0 && (
                <div className="mt-3 border-t border-border pt-2">
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-muted">Sources</div>
                  <div className="flex flex-wrap gap-1.5">
                    {m.sources.slice(0, 6).map((s) => (
                      <span key={s.id} className="chip text-[11px]" title={s.ref.path}>
                        {s.ref.path ?? s.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm border border-border bg-panel px-4 py-3 text-sm text-muted">
              <span className="inline-flex gap-1">
                <span className="animate-bounce">•</span>
                <span className="animate-bounce [animation-delay:120ms]">•</span>
                <span className="animate-bounce [animation-delay:240ms]">•</span>
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex items-center gap-2 border-t border-border p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!index}
          placeholder={index ? "Ask about the codebase…" : "Indexing…"}
          className="flex-1 rounded-xl border border-border bg-panel px-4 py-2.5 text-sm outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={!index || busy || !input.trim()}
          className="rounded-xl bg-accent/20 px-4 py-2.5 text-sm font-medium text-accent transition-colors hover:bg-accent/30 disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
