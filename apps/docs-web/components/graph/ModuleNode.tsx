"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";

export interface ModuleNodeData extends Record<string, unknown> {
  label: string;
  files: number;
  group: string;
  color: string;
  fanIn: number;
  fanOut: number;
  dimmed: boolean;
  highlighted: boolean;
}

/**
 * A module node rendered as a compact card: a group-coloured left rail, the
 * module path, and a file-count badge. Width scales with importance (fan-in) so
 * central modules read as larger. Dim/highlight states support click-to-focus.
 */
export function ModuleNode({ data, selected }: NodeProps) {
  const d = data as ModuleNodeData;
  const width = 168 + Math.min(64, d.fanIn * 10);

  return (
    <div
      style={{
        width,
        opacity: d.dimmed ? 0.28 : 1,
        transition: "opacity 120ms ease, box-shadow 120ms ease",
        display: "flex",
        alignItems: "stretch",
        borderRadius: 10,
        overflow: "hidden",
        background: "#12151d",
        border: `1px solid ${selected || d.highlighted ? d.color : "#232838"}`,
        boxShadow: selected
          ? `0 0 0 1px ${d.color}, 0 8px 28px -10px ${d.color}aa`
          : d.highlighted
            ? `0 0 0 1px ${d.color}55`
            : "none",
      }}
    >
      <span style={{ width: 4, background: d.color, flex: "0 0 auto" }} />
      <div style={{ padding: "7px 10px", minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 12,
            color: "#e6e9f0",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={d.label}
        >
          {d.label}
        </div>
        <div style={{ marginTop: 3, fontSize: 10.5, color: "#8a92a6", display: "flex", gap: 8 }}>
          <span>{d.files} files</span>
          {d.fanIn > 0 && <span>↓{d.fanIn}</span>}
          {d.fanOut > 0 && <span>↑{d.fanOut}</span>}
        </div>
      </div>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}
