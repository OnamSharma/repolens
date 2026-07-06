/** A single generated documentation file (path is relative to the out dir). */
export interface GeneratedDoc {
  /** Output path relative to the docs root, e.g. `README.md`. */
  path: string;
  /** Human title for sidebars/navigation. */
  title: string;
  content: string;
}

/** Sidebar/navigation manifest consumed by the docs website (Phase E). */
export interface DocManifest {
  project: string;
  generatedAt: string;
  generator: string;
  pages: Array<{ path: string; title: string }>;
}

export interface GenerateOptions {
  /** Where README.md should be written (repo root vs docs dir). */
  readmePath?: string;
  /** Cap on nodes in generated diagrams. */
  maxDiagramNodes?: number;
}
