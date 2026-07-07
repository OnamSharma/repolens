import GraphExplorer from "@/components/GraphExplorer";

export default function GraphPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Graph Explorer</h1>
        <p className="mt-1 text-muted">
          Module dependency graph, laid out by top-level directory. Click a node for details; drag
          to pan, scroll to zoom.
        </p>
      </header>
      <GraphExplorer />
    </div>
  );
}
