"use client";

import { SearchIndex, type SearchResult } from "@repolens/search";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { graph } from "@/lib/graph";

const PAGES = [
  { label: "Overview", href: "/", hint: "Stats, stack & findings" },
  { label: "Guide", href: "/guide", hint: "Documentation" },
  { label: "Graph Explorer", href: "/graph", hint: "Dependency graph" },
  { label: "Symbols", href: "/symbols", hint: "Functions, classes, types" },
  { label: "Diagrams", href: "/diagrams", hint: "Architecture · ER · class" },
  { label: "Search", href: "/search", hint: "Search the codebase" },
  { label: "Ask AI", href: "/ask", hint: "Chat with the repo" },
];

/** Sidebar button that opens the palette (⌘K also works anywhere). */
export function CommandPaletteButton() {
  return (
    <button
      onClick={() => window.dispatchEvent(new Event("repolens:cmdk"))}
      className="flex w-full items-center gap-2 rounded-lg border border-border bg-panel2/40 px-3 py-2 text-sm text-muted transition-colors hover:text-text"
    >
      <span className="text-accent">⌕</span>
      <span>Search…</span>
      <kbd className="ml-auto rounded border border-border bg-panel px-1.5 text-[10px]">⌘K</kbd>
    </button>
  );
}

type Item =
  | { kind: "page"; label: string; hint: string; href: string }
  | { kind: "result"; label: string; hint: string; query: string; badge: string };

const KIND_ICON: Record<string, string> = {
  symbol: "ƒ",
  module: "⬡",
  api: "↔",
  env: "⚙",
  finding: "⚠",
};

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const indexRef = useRef<SearchIndex | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K toggles the palette anywhere; a custom event opens it (for the
  // sidebar button).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("repolens:cmdk", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("repolens:cmdk", onOpen);
    };
  }, []);

  // Focus on open; reset on close.
  useEffect(() => {
    if (open) {
      setActive(0);
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      if (!indexRef.current) SearchIndex.build(graph).then((idx) => (indexRef.current = idx));
      return () => clearTimeout(t);
    }
    setQuery("");
    setResults([]);
  }, [open]);

  // Live code search as you type.
  useEffect(() => {
    const idx = indexRef.current;
    if (!idx || !query.trim()) {
      setResults([]);
      return;
    }
    let live = true;
    idx.search(query, 6).then((r) => live && setResults(r));
    return () => {
      live = false;
    };
  }, [query]);

  const q = query.trim().toLowerCase();
  const items: Item[] = [
    ...PAGES.filter((p) => p.label.toLowerCase().includes(q)).map(
      (p): Item => ({ kind: "page", label: p.label, hint: p.hint, href: p.href }),
    ),
    ...results.map(
      (r): Item => ({
        kind: "result",
        label: r.chunk.title,
        hint: r.chunk.ref.path ?? r.chunk.kind,
        query: r.chunk.title,
        badge: KIND_ICON[r.chunk.kind] ?? "•",
      }),
    ),
  ];

  const go = useCallback(
    (item: Item) => {
      setOpen(false);
      if (item.kind === "page") router.push(item.href);
      else router.push(`/search?q=${encodeURIComponent(item.query)}`);
    },
    [router],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const it = items[active];
      if (it) go(it);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-panel shadow-2xl glow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4">
          <span className="text-muted">⌕</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Jump to a page or search the code…"
            className="w-full bg-transparent py-4 text-sm outline-none placeholder:text-muted"
          />
        </div>

        <div className="max-h-[52vh] overflow-auto border-t border-border p-2">
          {items.length === 0 && (
            <div className="px-3 py-6 text-center text-sm text-muted">No matches for “{query}”.</div>
          )}
          {items.map((it, i) => (
            <button
              key={`${it.kind}-${i}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(it)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                active === i ? "bg-accent/15 text-text" : "text-muted hover:bg-panel2/50"
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-panel2 text-xs text-accent">
                {it.kind === "page" ? "→" : it.badge}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-text">{it.label}</span>
                <span className="block truncate font-mono text-xs text-muted">{it.hint}</span>
              </span>
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-muted">
                {it.kind === "page" ? "page" : "code"}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-muted">
          <span><kbd className="rounded border border-border bg-panel2 px-1">↑↓</kbd> navigate</span>
          <span><kbd className="rounded border border-border bg-panel2 px-1">↵</kbd> open</span>
          <span><kbd className="rounded border border-border bg-panel2 px-1">esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
