"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { graph } from "@/lib/graph";

const KIND_META: Record<string, { icon: string; color: string }> = {
  function: { icon: "ƒ", color: "#3987e5" },
  method: { icon: "ƒ", color: "#3987e5" },
  component: { icon: "◈", color: "#9085e9" },
  hook: { icon: "⎔", color: "#199e70" },
  class: { icon: "◇", color: "#c98500" },
  interface: { icon: "▢", color: "#d55181" },
  type: { icon: "T", color: "#d95926" },
  enum: { icon: "≣", color: "#e66767" },
  constant: { icon: "◆", color: "#8a92a6" },
  variable: { icon: "•", color: "#8a92a6" },
};

const fileById = new Map(graph.files.map((f) => [f.id, f.path] as const));

export default function SymbolsExplorer() {
  const [kind, setKind] = useState<string>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of graph.symbols) c[s.kind] = (c[s.kind] ?? 0) + 1;
    return c;
  }, []);

  const kinds = useMemo(
    () => Object.entries(counts).sort((a, b) => b[1] - a[1]),
    [counts],
  );

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      graph.symbols
        .filter((s) => (kind === "all" || s.kind === kind) && (!q || s.name.toLowerCase().includes(q)))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [kind, q],
  );

  const shown = filtered.slice(0, 400);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter symbols by name…"
          className="w-64 rounded-lg border border-border bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <span className="text-xs text-muted">
          {filtered.length} of {graph.symbols.length} symbols
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Chip active={kind === "all"} onClick={() => setKind("all")}>
          all <span className="opacity-60">{graph.symbols.length}</span>
        </Chip>
        {kinds.map(([k, n]) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
            <span style={{ color: KIND_META[k]?.color }}>{KIND_META[k]?.icon ?? "•"}</span> {k}{" "}
            <span className="opacity-60">{n}</span>
          </Chip>
        ))}
      </div>

      <div className="card divide-y divide-border overflow-hidden">
        {shown.map((s) => {
          const meta = KIND_META[s.kind] ?? { icon: "•", color: "#8a92a6" };
          const path = fileById.get(s.fileId);
          return (
            <Link
              key={s.id}
              href={`/search?q=${encodeURIComponent(s.name)}`}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-panel2/50"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-panel2 text-xs"
                style={{ color: meta.color }}
              >
                {meta.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-text">
                  {s.name}
                  {s.signature && (
                    <span className="ml-2 font-mono text-xs font-normal text-muted">
                      {s.signature.length > 70 ? `${s.signature.slice(0, 70)}…` : s.signature}
                    </span>
                  )}
                </div>
                {path && (
                  <div className="truncate font-mono text-xs text-muted">
                    {path}
                    {s.span ? `:${s.span.start.line + 1}` : ""}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-muted">
                {s.kind}
              </span>
            </Link>
          );
        })}
        {filtered.length > shown.length && (
          <div className="px-4 py-3 text-center text-xs text-muted">
            Showing first {shown.length} — refine your filter to see more.
          </div>
        )}
        {filtered.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-muted">No symbols match.</div>
        )}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
        active
          ? "border-accent bg-accent/15 text-accent"
          : "border-border bg-panel2/40 text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}
