import ChatPanel from "@/components/ChatPanel";

export default function AskPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Ask AI</h1>
        <p className="mt-1 text-muted">
          Chat with your repository. Retrieval runs entirely in your browser and every answer cites
          the code it drew from — a local model (Ollama) synthesises the prose when available.
        </p>
      </header>
      <ChatPanel />
    </div>
  );
}
