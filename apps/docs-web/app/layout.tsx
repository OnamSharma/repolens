import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import CommandPalette, { CommandPaletteButton } from "@/components/CommandPalette";
import { graph } from "@/lib/graph";

export const metadata: Metadata = {
  title: "RepoLens — Codebase Intelligence",
  description: "AI-powered documentation and codebase intelligence.",
};

const NAV = [
  { href: "/", label: "Overview", icon: "◆" },
  { href: "/guide", label: "Guide", icon: "📖" },
  { href: "/graph", label: "Graph Explorer", icon: "⬡" },
  { href: "/symbols", label: "Symbols", icon: "ƒ" },
  { href: "/diagrams", label: "Diagrams", icon: "◈" },
  { href: "/search", label: "Search", icon: "⌕" },
  { href: "/ask", label: "Ask AI", icon: "💬" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <div className="flex min-h-screen">
          <aside className="sticky top-0 flex h-screen w-64 flex-col border-r border-border bg-panel/40 p-5">
            <div className="mb-8 flex items-center gap-2">
              <span className="text-lg text-accent">🔎</span>
              <span className="text-lg font-semibold tracking-tight">RepoLens</span>
            </div>
            <div className="mb-4">
              <div className="text-xs uppercase tracking-wider text-muted">Project</div>
              <div className="mt-1 truncate text-sm font-medium">{graph.meta.name}</div>
            </div>
            <div className="mb-4">
              <CommandPaletteButton />
            </div>
            <nav className="flex flex-col gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-panel2 hover:text-text"
                >
                  <span className="text-accent">{item.icon}</span>
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto text-xs text-muted">
              {graph.meta.counts.files} files · {graph.meta.counts.symbols} symbols
            </div>
          </aside>
          <main className="flex-1 overflow-x-hidden">
            <div className="mx-auto max-w-6xl px-8 py-10">{children}</div>
          </main>
        </div>
        <CommandPalette />
      </body>
    </html>
  );
}
