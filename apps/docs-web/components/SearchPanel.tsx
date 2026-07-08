"use client";

import { SearchIndex, type SearchResult } from "@repolens/search";
import { useEffect, useMemo, useRef, useState } from "react";
import { graph } from "@/lib/graph";

const KIND_ICON: Record<string, string> = {
  symbol: "ƒ",
  module: "⬡",
  api: "↔",
  env: "⚙",
  finding: "⚠",
};

export default function SearchPanel() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [ready, setReady] = useState(false);
  const indexRef = useRef<SearchIndex | null>(null);

  // Build the hybrid index once, entirely in the browser (offline).
  useEffect(() => {
    let active = true;
    SearchIndex.build(graph).then((idx) => {
      if (!active) return;
      indexRef.current = idx;
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Prefill from a `?q=` param (e.g. when arriving from the command palette).
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQuery(initial);
  }, []);

  useEffect(() => {
    const idx = indexRef.current;
    if (!idx || query.trim().length === 0) {
      setResults([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      idx.search(query, 12).then((r) => active && setResults(r));
    }, 120);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query, ready]);

  const placeholder = useMemo(
    () => (ready ? "Search files, symbols, endpoints, findings…" : "Indexing repository…"),
    [ready],
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
          ⌕
        </span>
        <input
          autoFocus
          value={query}
          disabled={!ready}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-border bg-panel px-11 py-3 text-sm outline-none transition-colors focus:border-accent"
        />
      </div>

      {results.length > 0 && (
        <div className="card divide-y divide-border overflow-hidden">
          {results.map((r) => (
            <div key={r.chunk.id} className="flex items-center gap-3 px-4 py-3 hover:bg-panel2/50">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-panel2 text-accent">
                {KIND_ICON[r.chunk.kind] ?? "•"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{r.chunk.title}</div>
                {r.chunk.ref.path && (
                  <div className="truncate font-mono text-xs text-muted">
                    {r.chunk.ref.path}
                    {r.chunk.ref.line !== undefined ? `:${r.chunk.ref.line + 1}` : ""}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-xs text-muted">{r.chunk.kind}</span>
              <span className="shrink-0 font-mono text-xs text-accent">
                {Math.round(r.score * 100)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {ready && query.trim() && results.length === 0 && (
        <p className="text-sm text-muted">No matches for “{query}”.</p>
      )}
    </div>
  );
}
