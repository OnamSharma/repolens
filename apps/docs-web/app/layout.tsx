import type { Metadata } from "next";
import "./globals.css";
import CommandPalette from "@/components/CommandPalette";
import Nav from "@/components/Nav";
import { graph } from "@/lib/graph";

export const metadata: Metadata = {
  title: "RepoLens — Codebase Intelligence",
  description: "AI-powered documentation and codebase intelligence.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <div className="lg:flex">
          <Nav
            projectName={graph.meta.name}
            files={graph.meta.counts.files}
            symbols={graph.meta.counts.symbols}
          />
          <main className="min-w-0 flex-1 overflow-x-hidden">
            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">{children}</div>
          </main>
        </div>
        <CommandPalette />
      </body>
    </html>
  );
}
