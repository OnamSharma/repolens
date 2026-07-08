"use client";

import {
  architectureDiagram,
  classDiagram,
  erDiagram,
  moduleDependencyDiagram,
} from "@repolens/mermaid";
import { useMemo, useState } from "react";
import { graph } from "@/lib/graph";
import MermaidDiagram from "./MermaidDiagram";

const TABS = [
  { id: "architecture", label: "Architecture" },
  { id: "dependencies", label: "Dependencies" },
  { id: "class", label: "Classes" },
  { id: "er", label: "Database (ER)" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function DiagramsView() {
  const [tab, setTab] = useState<TabId>("architecture");

  const diagrams = useMemo<Record<TabId, string>>(
    () => ({
      architecture: architectureDiagram(graph),
      dependencies: moduleDependencyDiagram(graph, { maxNodes: 44 }),
      class: classDiagram(graph, { maxClasses: 24 }),
      er: erDiagram(graph.data),
    }),
    [],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-panel/40 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
              tab === t.id ? "bg-accent/20 text-accent" : "text-muted hover:text-text"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Re-mount per tab so Mermaid re-renders the newly selected diagram. */}
      <MermaidDiagram key={tab} code={diagrams[tab]} />

      <details className="rounded-xl border border-border bg-panel/40 p-3 text-sm">
        <summary className="cursor-pointer text-muted">View Mermaid source</summary>
        <pre className="mt-3 overflow-x-auto text-xs text-muted">{diagrams[tab]}</pre>
      </details>
    </div>
  );
}
