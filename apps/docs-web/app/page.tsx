import Link from "next/link";
import { graph, severityColor } from "@/lib/graph";

function topDependencies(): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const e of graph.edges) {
    if (e.kind !== "imports" || !e.external) continue;
    const name = e.to.startsWith("@") ? e.to.split("/").slice(0, 2).join("/") : e.to.split("/")[0];
    if (!name || name.startsWith("node:")) continue;
    const key = `${e.from}|${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

function findingsBySeverity(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of graph.findings) out[f.severity] = (out[f.severity] ?? 0) + 1;
  return out;
}

const STACK_GROUPS: Array<[string, keyof typeof graph.stack]> = [
  ["Frameworks", "frameworks"],
  ["Databases", "databases"],
  ["ORM", "orms"],
  ["Cloud", "cloud"],
  ["CI", "ci"],
  ["Build", "buildTools"],
];

export default function OverviewPage() {
  const c = graph.meta.counts;
  const stats = [
    { label: "Files", value: c.files },
    { label: "Symbols", value: c.symbols },
    { label: "Edges", value: c.edges },
    { label: "Modules", value: c.modules },
    { label: "Lines", value: c.loc.toLocaleString() },
  ];
  const deps = topDependencies();
  const sev = findingsBySeverity();
  const stackChips = STACK_GROUPS.flatMap(([, key]) =>
    (graph.stack[key] as Array<{ name: string }>).map((t) => t.name),
  );

  return (
    <div className="space-y-8">
      <header>
        <div className="mb-2 flex items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{graph.meta.name}</h1>
          <span className="chip">{graph.meta.languages.join(", ") || "unknown"}</span>
        </div>
        <p className="max-w-2xl text-muted">
          A {graph.meta.languages.join(" & ") || "code"} project with {c.files} files across{" "}
          {c.modules} modules. This site is a live renderer over the RepoLens knowledge graph.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <div className="text-2xl font-semibold text-accent">{s.value}</div>
            <div className="mt-1 text-xs uppercase tracking-wider text-muted">{s.label}</div>
          </div>
        ))}
      </section>

      {stackChips.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 text-sm font-medium text-muted">Detected stack</h2>
          <div className="flex flex-wrap gap-2">
            {stackChips.map((name) => (
              <span key={name} className="chip">
                {name}
              </span>
            ))}
            {graph.stack.packageManager !== "unknown" && (
              <span className="chip">{graph.stack.packageManager}</span>
            )}
            {graph.stack.hasDocker && <span className="chip">Docker</span>}
            {graph.stack.isMonorepo && <span className="chip">monorepo</span>}
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted">Health & findings</h2>
            <Link href="/search" className="text-xs text-accent hover:underline">
              search →
            </Link>
          </div>
          {graph.findings.length === 0 ? (
            <p className="text-sm text-emerald-400">✔ No issues detected</p>
          ) : (
            <div className="space-y-2">
              {["critical", "high", "medium", "low", "info"]
                .filter((s) => sev[s])
                .map((s) => (
                  <div key={s} className="flex items-center gap-3 text-sm">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ background: severityColor(s) }}
                    />
                    <span className="capitalize">{s}</span>
                    <span className="ml-auto font-mono text-muted">{sev[s]}</span>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-sm font-medium text-muted">Top dependencies</h2>
          <div className="space-y-2">
            {deps.map((d) => (
              <div key={d.name} className="flex items-center gap-3 text-sm">
                <span className="truncate font-mono">{d.name}</span>
                <div className="ml-auto flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-panel2">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${(d.count / deps[0]!.count) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-xs text-muted">{d.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted">Modules</h2>
          <Link href="/graph" className="text-xs text-accent hover:underline">
            open graph explorer →
          </Link>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {graph.modules
            .filter((m) => m.fileIds.length > 0)
            .sort((a, b) => b.fileIds.length - a.fileIds.length)
            .slice(0, 10)
            .map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg bg-panel2/50 px-3 py-2">
                <span className="truncate font-mono text-sm">{m.path || "(root)"}</span>
                <span className="ml-auto text-xs text-muted">{m.fileIds.length} files</span>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
