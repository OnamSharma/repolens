"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandPaletteButton } from "./CommandPalette";

const NAV = [
  { href: "/", label: "Overview", icon: "◆" },
  { href: "/guide", label: "Guide", icon: "📖" },
  { href: "/graph", label: "Graph Explorer", icon: "⬡" },
  { href: "/symbols", label: "Symbols", icon: "ƒ" },
  { href: "/diagrams", label: "Diagrams", icon: "◈" },
  { href: "/search", label: "Search", icon: "⌕" },
  { href: "/ask", label: "Ask AI", icon: "💬" },
];

export default function Nav({
  projectName,
  files,
  symbols,
}: {
  projectName: string;
  files: number;
  symbols: number;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the drawer whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      {/* Mobile top bar (hidden on desktop). */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <span className="text-accent">🔎</span>
          <span className="font-semibold tracking-tight">RepoLens</span>
        </div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-lg border border-border p-2 text-muted hover:text-text"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      {/* Backdrop for the mobile drawer. */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      {/* Sidebar (desktop) / slide-in drawer (mobile). */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-panel p-5 transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:translate-x-0 lg:bg-panel/40 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg text-accent">🔎</span>
            <span className="text-lg font-semibold tracking-tight">RepoLens</span>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="text-muted hover:text-text lg:hidden"
          >
            ✕
          </button>
        </div>

        <div className="mb-4">
          <div className="text-xs uppercase tracking-wider text-muted">Project</div>
          <div className="mt-1 truncate text-sm font-medium">{projectName}</div>
        </div>

        <div className="mb-4">
          <CommandPaletteButton />
        </div>

        <nav className="flex flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active ? "bg-panel2 text-text" : "text-muted hover:bg-panel2 hover:text-text"
                }`}
              >
                <span className="text-accent">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 text-xs text-muted">
          {files} files · {symbols} symbols
        </div>
      </aside>
    </>
  );
}
