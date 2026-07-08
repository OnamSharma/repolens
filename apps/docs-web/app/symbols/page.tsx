import SymbolsExplorer from "@/components/SymbolsExplorer";

export const metadata = {
  title: "Symbols — RepoLens",
  description: "Browse every function, class, component, hook and type in the codebase.",
};

export default function SymbolsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Symbols</h1>
        <p className="mt-1 text-muted">
          Every function, class, component, hook, interface and type RepoLens extracted — filter by
          kind or name, and jump to any of them in search.
        </p>
      </header>
      <SymbolsExplorer />
    </div>
  );
}
