"use client";

import {
  Background,
  Controls,
  type Edge,
  MarkerType,
  MiniMap,
  type Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { graph } from "@/lib/graph";
import { ModuleNode, type ModuleNodeData } from "./graph/ModuleNode";
import { assignGroupColors } from "./graph/palette";

const nodeTypes = { module: ModuleNode };

interface BaseModule {
  id: string;
  path: string;
  group: string;
  color: string;
  files: number;
  fanIn: number;
  fanOut: number;
  x: number;
  y: number;
}

interface BaseGraph {
  modules: BaseModule[];
  edges: Array<{ id: string; source: string; target: string; weight: number }>;
  adjacency: Map<string, Set<string>>;
  groups: Array<{ name: string; color: string }>;
}

/** Build the layout + colouring once from the RepoGraph (pure, memoised). */
function buildBaseGraph(): BaseGraph {
  // A dependency graph is about *code* — keep modules that contain at least one
  // source file, dropping config/doc-only folders (.github, docs, examples…).
  const sourceFileIds = new Set(
    graph.files.filter((f) => f.role === "source").map((f) => f.id),
  );
  const modules = graph.modules.filter((m) => m.fileIds.some((id) => sourceFileIds.has(id)));
  const fileToModule = new Map<string, string>();
  for (const m of modules) for (const f of m.fileIds) fileToModule.set(f, m.id);

  const fanIn = new Map<string, number>();
  const fanOut = new Map<string, number>();
  const edgeWeight = new Map<string, number>();
  const adjacency = new Map<string, Set<string>>();
  for (const e of graph.edges) {
    if (e.kind !== "imports" || e.external) continue;
    const from = fileToModule.get(e.from);
    const to = fileToModule.get(e.to);
    if (!from || !to || from === to) continue;
    fanOut.set(from, (fanOut.get(from) ?? 0) + 1);
    fanIn.set(to, (fanIn.get(to) ?? 0) + 1);
    edgeWeight.set(`${from}|${to}`, (edgeWeight.get(`${from}|${to}`) ?? 0) + (e.weight ?? 1));
    (adjacency.get(from) ?? adjacency.set(from, new Set()).get(from)!).add(to);
    (adjacency.get(to) ?? adjacency.set(to, new Set()).get(to)!).add(from);
  }

  const topOf = (path: string): string => path.split("/")[0] || "(root)";

  // Order groups by module count so the biggest gets the first (bluest) hue.
  const groupCount = new Map<string, number>();
  for (const m of modules) groupCount.set(topOf(m.path), (groupCount.get(topOf(m.path)) ?? 0) + 1);
  const groupsBySize = [...groupCount.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  const colorOf = assignGroupColors(groupsBySize);

  // Columnar layout: one column per group, modules sorted by centrality.
  const COL = 320;
  const ROW = 78;
  const base: BaseModule[] = [];
  groupsBySize.forEach((group, col) => {
    const inGroup = modules
      .filter((m) => topOf(m.path) === group)
      .sort((a, b) => (fanIn.get(b.id) ?? 0) - (fanIn.get(a.id) ?? 0));
    inGroup.forEach((m, row) => {
      base.push({
        id: m.id,
        path: m.path || "(root)",
        group,
        color: colorOf.get(group)!,
        files: m.fileIds.length,
        fanIn: fanIn.get(m.id) ?? 0,
        fanOut: fanOut.get(m.id) ?? 0,
        x: col * COL,
        y: row * ROW,
      });
    });
  });

  const edges = [...edgeWeight.entries()].map(([key, weight]) => {
    const [source, target] = key.split("|") as [string, string];
    return { id: key, source, target, weight };
  });

  return {
    modules: base,
    edges,
    adjacency,
    groups: groupsBySize.map((name) => ({ name, color: colorOf.get(name)! })),
  };
}

export default function GraphExplorer() {
  const base = useMemo(buildBaseGraph, []);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // A click locks the focus; hovering previews it. Selection wins.
  const focusId = selected ?? hovered;
  const colorById = useMemo(
    () => new Map(base.modules.map((m) => [m.id, m.color] as const)),
    [base],
  );

  const neighbors = useMemo(
    () => (focusId ? (base.adjacency.get(focusId) ?? new Set<string>()) : null),
    [focusId, base],
  );

  const q = query.trim().toLowerCase();

  // Esc clears a locked selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const nodes: Node<ModuleNodeData>[] = useMemo(
    () =>
      base.modules.map((m) => {
        const isFocus = m.id === focusId;
        const isNeighbor = neighbors?.has(m.id) ?? false;
        const focusActive = focusId !== null;
        const searchActive = q.length > 0;
        const matches = q.length === 0 || m.path.toLowerCase().includes(q);
        const dimmed = (focusActive && !isFocus && !isNeighbor) || (searchActive && !matches);
        return {
          id: m.id,
          type: "module",
          position: { x: m.x, y: m.y },
          selected: m.id === selected,
          data: {
            label: m.path,
            files: m.files,
            group: m.group,
            color: m.color,
            fanIn: m.fanIn,
            fanOut: m.fanOut,
            dimmed,
            highlighted: isFocus || isNeighbor || (searchActive && matches),
          },
        };
      }),
    [base, focusId, selected, neighbors, q],
  );

  const edges: Edge[] = useMemo(
    () =>
      base.edges.map((e) => {
        const touches = focusId !== null && (e.source === focusId || e.target === focusId);
        const focusActive = focusId !== null;
        const color = colorById.get(e.source) ?? "#2b3350";
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: "smoothstep",
          animated: touches,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: touches ? color : "#2b3350",
          },
          style: {
            stroke: touches ? color : "#2b3350",
            strokeWidth: touches ? 2 : 1,
            opacity: focusActive && !touches ? 0.1 : 0.5,
          },
        };
      }),
    [base, focusId, colorById],
  );

  const onNodeEnter = useCallback((_: unknown, node: Node) => setHovered(node.id), []);
  const onNodeLeave = useCallback(() => setHovered(null), []);

  const selectedModule = base.modules.find((m) => m.id === selected);
  const deps = selected ? [...(base.adjacency.get(selected) ?? [])] : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter modules…"
          className="w-56 rounded-lg border border-border bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {base.groups.map((g) => (
            <span key={g.name} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} />
              {g.name}
            </span>
          ))}
        </div>
        {selected && (
          <button
            onClick={() => setSelected(null)}
            className="ml-auto text-xs text-accent hover:underline"
          >
            clear selection
          </button>
        )}
      </div>

      <div className="relative h-[68vh] overflow-hidden rounded-2xl border border-border">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          minZoom={0.2}
          proOptions={{ hideAttribution: true }}
          onNodeClick={(_, node) => setSelected((cur) => (cur === node.id ? null : node.id))}
          onNodeMouseEnter={onNodeEnter}
          onNodeMouseLeave={onNodeLeave}
          onPaneClick={() => setSelected(null)}
        >
          <Background color="#1a1f2e" gap={22} />
          <Controls className="!bg-panel !border-border" showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => (n.data as ModuleNodeData)?.color ?? "#2b3350"}
            maskColor="rgba(11,13,18,0.72)"
            style={{ background: "#12151d", border: "1px solid #232838" }}
          />
        </ReactFlow>

        {selectedModule && (
          <div className="absolute right-4 top-4 w-72 rounded-xl border border-border bg-panel/95 p-4 text-sm backdrop-blur glow">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: selectedModule.color }} />
              <span className="truncate font-mono text-accent">{selectedModule.path}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ["files", selectedModule.files],
                ["imports", selectedModule.fanOut],
                ["imported by", selectedModule.fanIn],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-panel2/60 py-2">
                  <div className="text-base font-semibold text-text">{value}</div>
                  <div className="text-[10px] uppercase tracking-wider text-muted">{label}</div>
                </div>
              ))}
            </div>
            {deps.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 text-[10px] uppercase tracking-wider text-muted">
                  Connected modules
                </div>
                <div className="max-h-40 space-y-1 overflow-auto">
                  {deps.map((id) => {
                    const m = base.modules.find((x) => x.id === id);
                    if (!m) return null;
                    return (
                      <button
                        key={id}
                        onClick={() => setSelected(id)}
                        className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left font-mono text-xs text-muted hover:bg-panel2/60 hover:text-text"
                      >
                        <span className="h-2 w-2 rounded-sm" style={{ background: m.color }} />
                        <span className="truncate">{m.path}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted">
        {base.modules.length} modules · {base.edges.length} dependencies. Arrows point from a module
        to what it imports. Hover to preview, click to lock focus, <kbd className="rounded border border-border bg-panel2 px-1">Esc</kbd> or
        background to reset.
      </p>
    </div>
  );
}
