import { moduleId, type Edge, type FileNode, type ModuleNode } from "@repolens/shared";

/** Deterministic purpose hints from conventional folder names. */
const PURPOSE_BY_NAME: Record<string, string> = {
  components: "Reusable UI components",
  ui: "UI primitives and design-system components",
  hooks: "React hooks encapsulating stateful logic",
  utils: "Generic utility/helper functions",
  lib: "Shared library code and integrations",
  services: "Business-logic services",
  api: "API route handlers and clients",
  routes: "Route handlers",
  controllers: "Request controllers",
  middleware: "Request/response middleware",
  models: "Data models / ORM entities",
  entities: "Data models / ORM entities",
  repositories: "Data-access repositories",
  pages: "Page-level route components",
  app: "Application entry and top-level routing",
  server: "Server bootstrap and runtime",
  config: "Configuration",
  types: "Shared TypeScript types",
  schema: "Schema and validation definitions",
  store: "Client/server state management",
  workers: "Background workers and jobs",
  jobs: "Scheduled/background jobs",
  test: "Automated tests",
  tests: "Automated tests",
};

function dirOf(path: string): string {
  const idx = path.lastIndexOf("/");
  return idx < 0 ? "." : path.slice(0, idx);
}

function inferPurpose(dir: string): string | undefined {
  const name = dir.split("/").pop() ?? dir;
  return PURPOSE_BY_NAME[name.toLowerCase()];
}

/**
 * Group files into module nodes by directory and attach an inferred purpose.
 * Purpose is a deterministic heuristic here; the AI layer may refine it later
 * — but the structure is always correct without any model.
 */
export function buildModules(files: readonly FileNode[]): ModuleNode[] {
  const byDir = new Map<string, FileNode[]>();
  for (const f of files) {
    const dir = dirOf(f.path);
    (byDir.get(dir) ?? byDir.set(dir, []).get(dir)!).push(f);
  }

  const modules: ModuleNode[] = [];
  for (const [dir, dirFiles] of byDir) {
    const id = moduleId(dir);
    modules.push({
      id,
      path: dir,
      name: dir.split("/").pop() || dir,
      fileIds: dirFiles.map((f) => f.id),
      purpose: inferPurpose(dir),
    });
    for (const f of dirFiles) f.moduleId = id;
  }
  return modules.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Cohesion = fraction of a module's internal-target import edges that stay
 * within the module. 1 = fully self-contained; low = leaky/entangled.
 */
export function computeCohesion(modules: ModuleNode[], edges: readonly Edge[]): void {
  const fileToModule = new Map<string, string>();
  for (const m of modules) for (const fid of m.fileIds) fileToModule.set(fid, m.id);

  const internal = new Map<string, number>();
  const total = new Map<string, number>();
  for (const e of edges) {
    if (e.kind !== "imports" || e.external) continue;
    const fromMod = fileToModule.get(e.from);
    const toMod = fileToModule.get(e.to);
    if (!fromMod || !toMod) continue;
    total.set(fromMod, (total.get(fromMod) ?? 0) + 1);
    if (fromMod === toMod) internal.set(fromMod, (internal.get(fromMod) ?? 0) + 1);
  }
  for (const m of modules) {
    const t = total.get(m.id) ?? 0;
    m.cohesion = t === 0 ? 1 : (internal.get(m.id) ?? 0) / t;
  }
}
