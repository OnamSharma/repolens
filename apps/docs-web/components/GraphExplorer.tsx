"use client";

import {
  Background,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";
import { graph } from "@/lib/graph";

interface ModuleNodeData extends Record<string, unknown> {
  label: string;
  files: number;
}

function buildGraph(): { nodes: Node<ModuleNodeData>[]; edges: Edge[] } {
  const modules = graph.modules.filter((m) => m.fileIds.length > 0);
  const fileToModule = new Map<string, string>();
  for (const m of modules) for (const f of m.fileIds) fileToModule.set(f, m.id);

  const topOf = (path: string): string => path.split("/")[0] || "(root)";
  const groups = new Map<string, typeof modules>();
  for (const m of modules) {
    const g = topOf(m.path);
    (groups.get(g) ?? groups.set(g, []).get(g)!).push(m);
  }

  // Columnar layout: one column per top-level directory.
  const nodes: Node<ModuleNodeData>[] = [];
  let col = 0;
  for (const [, mods] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    mods.forEach((m, row) => {
      nodes.push({
        id: m.id,
        position: { x: col * 280, y: row * 92 },
        data: { label: m.path || "(root)", files: m.fileIds.length },
        style: {
          background: "#161a24",
          color: "#e6e9f0",
          border: "1px solid #2b3350",
          borderRadius: 10,
          fontSize: 12,
          width: 220,
        },
      });
    });
    col++;
  }

  const seen = new Map<string, Edge>();
  for (const e of graph.edges) {
    if (e.kind !== "imports" || e.external) continue;
    const from = fileToModule.get(e.from);
    const to = fileToModule.get(e.to);
    if (!from || !to || from === to) continue;
    const id = `${from}->${to}`;
    const existing = seen.get(id);
    if (existing) continue;
    seen.set(id, {
      id,
      source: from,
      target: to,
      animated: (e.weight ?? 1) > 2,
      style: { stroke: "#2b3350" },
    });
  }

  return { nodes, edges: [...seen.values()] };
}

export default function GraphExplorer() {
  const { nodes, edges } = useMemo(buildGraph, []);
  const [selected, setSelected] = useState<Node<ModuleNodeData> | null>(null);

  return (
    <div className="relative h-[70vh] overflow-hidden rounded-2xl border border-border">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => setSelected(node as Node<ModuleNodeData>)}
        defaultEdgeOptions={{ style: { stroke: "#2b3350" } }}
      >
        <Background color="#1a1f2e" gap={20} />
        <Controls className="!bg-panel !border-border" />
        <MiniMap
          pannable
          zoomable
          nodeColor="#2b3350"
          maskColor="rgba(11,13,18,0.7)"
          style={{ background: "#12151d", border: "1px solid #232838" }}
        />
      </ReactFlow>
      {selected && (
        <div className="absolute right-4 top-4 w-64 rounded-xl border border-border bg-panel p-4 text-sm glow">
          <div className="font-mono text-accent">{selected.data.label}</div>
          <div className="mt-1 text-muted">{selected.data.files} files</div>
        </div>
      )}
    </div>
  );
}
