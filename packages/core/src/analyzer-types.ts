import type {
  ApiEndpoint,
  DataModel,
  EnvVar,
  FileNode,
  Finding,
  RepoGraph,
  StackFacts,
} from "@repolens/shared";

/**
 * Analyzers are injected into the engine rather than imported by it, so `core`
 * never depends on `@repolens/analyzer` (no tier inversion). The CLI/API compose
 * the two. All analyzers are deterministic — zero AI — so their output is
 * reproducible and unit-testable.
 */

export interface FileAnalysisInput {
  file: FileNode;
  /** Full file contents, already read once by the engine (no re-read). */
  content: string;
}

/** Facts a per-file analyzer can contribute to the graph. */
export interface FileContribution {
  findings?: Finding[];
  env?: EnvVar[];
  apis?: ApiEndpoint[];
}

/** Runs against a single file during the engine's read pass. */
export interface FileAnalyzer {
  readonly id: string;
  /** Cheap predicate so we only run relevant analyzers per file. */
  supports(file: FileNode): boolean;
  analyzeFile(input: FileAnalysisInput): FileContribution;
}

export interface ProjectAnalysisInput {
  root: string;
  /** The graph with files/symbols/edges/modules already populated. */
  graph: RepoGraph;
  /** Read a repo-relative file from disk (few manifest reads, cached). */
  readFile(relPath: string): Promise<string | undefined>;
}

/** Facts a whole-project analyzer can contribute. */
export interface ProjectContribution {
  findings?: Finding[];
  stack?: Partial<StackFacts>;
  env?: EnvVar[];
  apis?: ApiEndpoint[];
  data?: DataModel[];
}

/** Runs once after the graph is built (stack detection, cycles, dead code…). */
export interface ProjectAnalyzer {
  readonly id: string;
  analyzeProject(
    input: ProjectAnalysisInput,
  ): Promise<ProjectContribution> | ProjectContribution;
}

export interface AnalyzerSet {
  file?: FileAnalyzer[];
  project?: ProjectAnalyzer[];
}
