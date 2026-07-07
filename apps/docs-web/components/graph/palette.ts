/**
 * Categorical palette for colouring graph nodes by top-level group. These are
 * the dataviz reference palette's dark hues, validated against the graph
 * surface (#0b0d12): worst adjacent CVD ΔE 23.7, all ≥ 3:1 contrast. Assigned
 * to groups in fixed order (never cycled); a 9th+ group folds into "other".
 */
export const GROUP_HUES = [
  "#3987e5", // blue
  "#199e70", // aqua
  "#c98500", // yellow
  "#9085e9", // violet
  "#e66767", // red
  "#d55181", // magenta
  "#d95926", // orange
] as const;

export const OTHER_HUE = "#8a92a6";

/** Deterministic group → colour map, ordered by group size (largest first). */
export function assignGroupColors(groupsBySize: string[]): Map<string, string> {
  const map = new Map<string, string>();
  groupsBySize.forEach((group, i) => {
    map.set(group, i < GROUP_HUES.length ? GROUP_HUES[i]! : OTHER_HUE);
  });
  return map;
}
