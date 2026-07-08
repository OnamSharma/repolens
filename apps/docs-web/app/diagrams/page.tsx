import DiagramsView from "@/components/DiagramsView";

export default function DiagramsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Diagrams</h1>
        <p className="mt-1 text-muted">
          Architecture, dependency, class and ER diagrams — generated from the knowledge graph and
          rendered live. Every diagram is also available as Mermaid source.
        </p>
      </header>
      <DiagramsView />
    </div>
  );
}
