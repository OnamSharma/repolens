import SearchPanel from "@/components/SearchPanel";

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Search &amp; Ask</h1>
        <p className="mt-1 text-muted">
          Hybrid semantic + lexical search over every symbol, module, endpoint, environment
          variable and finding — running entirely in your browser, offline.
        </p>
      </header>
      <SearchPanel />
    </div>
  );
}
