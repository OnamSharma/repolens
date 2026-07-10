"use client";

import { useEffect, useState, type ReactNode } from "react";

const SECTIONS = [
  { id: "introduction", title: "Introduction" },
  { id: "install", title: "Installation & quick start" },
  { id: "cli", title: "CLI reference" },
  { id: "how-it-works", title: "How it works" },
  { id: "configuration", title: "Configuration" },
  { id: "ai", title: "AI & providers" },
  { id: "architecture", title: "Architecture" },
  { id: "web-app", title: "The web app" },
  { id: "ecosystem", title: "Ecosystem" },
  { id: "contributing", title: "Contributing" },
];

function Code({ children }: { children: ReactNode }) {
  return (
    <pre className="my-3 overflow-x-auto rounded-xl border border-border bg-[#0e1119] p-4 text-[13px] leading-relaxed text-[#c9d3ff]">
      <code>{children}</code>
    </pre>
  );
}

function C({ children }: { children: ReactNode }) {
  return <code className="rounded bg-panel2 px-1.5 py-0.5 font-mono text-[0.85em] text-accent">{children}</code>;
}

function Callout({ children, label = "Note" }: { children: ReactNode; label?: string }) {
  return (
    <div className="my-4 rounded-xl border border-accent/30 bg-accent/5 p-4 text-sm">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">{label}</div>
      <div className="text-muted">{children}</div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border pt-10">
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-muted [&_a]:text-accent [&_a:hover]:underline [&_strong]:text-text">
        {children}
      </div>
    </section>
  );
}

/** Scroll-spy: highlights the TOC entry for the section in view. */
function useActiveSection(): string {
  const [active, setActive] = useState(SECTIONS[0]!.id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);
  return active;
}

export default function GuideContent() {
  const active = useActiveSection();

  return (
    <div className="flex gap-10">
      <article className="min-w-0 flex-1 space-y-2">
        <Section id="introduction" title="Introduction">
          <p>
            <strong>RepoLens</strong> turns any repository into documentation you can read, diagrams
            you can explore, and an assistant you can ask. Point it at a project and it produces a
            README, architecture and dependency diagrams, an API and environment reference, a
            security report, and an AI chat over the code — in seconds.
          </p>
          <p>
            Most documentation tools are <em>transformers</em>: they walk an AST and print what they
            see (<C>code → text</C>). RepoLens works like a <strong>compiler</strong>. It first
            builds a semantic knowledge graph of the repository — the <C>RepoGraph</C> — and then
            renders every output from that single understanding.
          </p>
          <Code>{`  code  ──▶  RepoGraph  ──▶  Insights  ──▶  Renderers
 (parse)     (understand)     (reason)      (README · diagrams · graph · chat)`}</Code>
          <p>
            Because everything is a renderer over one graph, improving the parser improves the
            README, the diagrams, the search, and the AI answers all at once.
          </p>
          <Callout label="Core principle">
            <strong>Deterministic-first, AI-optional.</strong> The analysis is 100% deterministic and
            reproducible — no AI is involved in extracting facts. The language model only narrates
            facts already in the graph; it never invents structure. Everything works fully offline
            with no API key.
          </Callout>
        </Section>

        <Section id="install" title="Installation & quick start">
          <p>
            RepoLens ships as a single CLI, <C>@onamsharma/repolens</C>. No install required — run it with{" "}
            <C>npx</C> in any repository:
          </p>
          <Code>{`# Scan the current repo and print an intelligence summary
npx @onamsharma/repolens

# Generate README.md + docs/ (architecture, API, env, database, security)
npx @onamsharma/repolens build

# Ask questions about the code
npx @onamsharma/repolens ask "how does authentication work?"

# Semantic + lexical search
npx @onamsharma/repolens search "payment logic"`}</Code>
          <p>
            It works on <strong>TypeScript, JavaScript, Python, and Go</strong> repositories, with no
            configuration and no API key.
          </p>
          <p>Prefer a global command? Install it once:</p>
          <Code>{`npm install -g @onamsharma/repolens
repolens            # then run \`repolens\` (or \`docgen\`) anywhere`}</Code>
        </Section>

        <Section id="cli" title="CLI reference">
          <p>Every command accepts an optional path argument (defaults to the current directory).</p>
          <div className="my-3 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="py-2 pr-4 font-medium">Command</th>
                  <th className="py-2 pr-4 font-medium">What it does</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[13px]">
                {[
                  ["scan", "Print a summary: stack, symbol counts, findings"],
                  ["build", "Generate README.md + docs/ (offline)"],
                  ["security", "Security & code-health report (CI-friendly exit code)"],
                  ["ask \"<q>\"", "Answer a question via retrieval over the repo"],
                  ["search \"<q>\"", "Hybrid semantic + lexical search"],
                  ["analyze", "Write the full RepoGraph as JSON"],
                  ["init", "Scaffold a repolens.config.json"],
                ].map(([cmd, desc]) => (
                  <tr key={cmd} className="border-b border-border/60">
                    <td className="whitespace-nowrap py-2 pr-4 text-accent">{cmd}</td>
                    <td className="py-2 pr-4 font-sans text-muted">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Useful flags:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>
              <C>--cache</C> — reuse unchanged files for near-instant re-runs (on <C>scan</C>,{" "}
              <C>build</C>, <C>analyze</C>).
            </li>
            <li>
              <C>--json</C> — machine-readable output for CI (on <C>scan</C>, <C>security</C>).
            </li>
            <li>
              <C>--min high</C> — only show high/critical findings; <C>security</C> exits non-zero on
              them, so it doubles as a CI gate.
            </li>
            <li>
              <C>--force</C> — let <C>build</C> overwrite an existing <C>README.md</C> (otherwise it
              writes <C>README.generated.md</C> to protect your work).
            </li>
          </ul>
        </Section>

        <Section id="how-it-works" title="How it works">
          <p>The engine runs a deterministic pipeline:</p>
          <Code>{`scan → read → parse → build graph → analyze → (generate · embed · render)`}</Code>
          <ul className="ml-5 list-disc space-y-2">
            <li>
              <strong>Scan</strong> walks the repo, honouring <C>.gitignore</C> and skipping{" "}
              <C>node_modules</C>, build output, and caches.
            </li>
            <li>
              <strong>Parse</strong> extracts symbols (functions, classes, React components, hooks,
              routes, models) and imports. TypeScript/JavaScript use the TypeScript Compiler API;
              Python and Go use dependency-free parsers. They all sit behind one{" "}
              <C>LanguageParser</C> interface.
            </li>
            <li>
              <strong>Build graph</strong> resolves imports into a single discriminated{" "}
              <C>Edge</C> relation. Dependency maps, circular-dependency detection, and dead-code
              detection are all <em>queries over that one relation</em>.
            </li>
            <li>
              <strong>Analyze</strong> runs zero-AI analyzers: stack detection, secrets, injection /
              XSS, environment variables, API endpoints, ORM models, and dependency health.
            </li>
          </ul>
          <p>
            The result is the <C>RepoGraph</C>: a validated, JSON-serialisable model with{" "}
            <C>files</C>, <C>symbols</C>, <C>edges</C>, <C>modules</C>, <C>stack</C>, <C>apis</C>,{" "}
            <C>data</C>, <C>env</C>, and <C>findings</C>. Every output — README, diagrams, this
            website — is a renderer over it.
          </p>
        </Section>

        <Section id="configuration" title="Configuration">
          <p>
            Configuration is optional. Run <C>npx @onamsharma/repolens init</C> to scaffold a{" "}
            <C>repolens.config.json</C>:
          </p>
          <Code>{`{
  "ignore": ["**/*.min.js", "**/__generated__/**"],
  "cache": true,
  "output": ".",
  "ai": { "provider": "ollama", "model": "llama3.1" }
}`}</Code>
          <p>
            The precedence is <strong>built-in defaults → config file → CLI flags</strong>, so a flag
            always wins. Use <C>ignore</C> to exclude paths, <C>output</C> to set where{" "}
            <C>build</C> writes, and <C>ai</C> to pick a provider and model.
          </p>
        </Section>

        <Section id="ai" title="AI & providers">
          <p>
            AI is additive. The full analysis, docs, and search work with no model at all. When you
            do want synthesised answers, RepoLens is <strong>local-first</strong>: it uses{" "}
            <a href="https://ollama.com" target="_blank" rel="noreferrer">Ollama</a> by default.
          </p>
          <p>Prefer the cloud? Set an environment variable and it's picked up automatically:</p>
          <Code>{`OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, or OPENROUTER_API_KEY`}</Code>
          <p>
            Retrieval is always deterministic. For a question, RepoLens embeds the repo into a hybrid
            (semantic + lexical) index, retrieves the most relevant symbols and modules, and passes
            them to the model as context. The model narrates those facts and cites the files — it
            never sees the whole repo, and never invents structure.
          </p>
          <Callout label="Privacy">
            Offline, nothing leaves your machine. With a cloud key set, only small retrieved snippets
            are sent to that provider to phrase the answer.
          </Callout>
        </Section>

        <Section id="architecture" title="Architecture">
          <p>
            RepoLens is a pnpm + Turborepo monorepo. Lower tiers never depend on higher ones, so the
            graph and analysis stay pure and testable.
          </p>
          <ul className="ml-5 list-disc space-y-1">
            <li><C>@repolens/shared</C> — the <C>RepoGraph</C> schema (zod), ids, logging</li>
            <li><C>@repolens/parser</C> — TS Compiler API + Python parser → symbols & imports</li>
            <li><C>@repolens/graph</C> — import resolution, cycles, dead code, stats</li>
            <li><C>@repolens/core</C> — the scan → parse → build engine + incremental cache</li>
            <li><C>@repolens/analyzer</C> — deterministic analyzers (stack, secrets, API, env…)</li>
            <li><C>@repolens/generator</C> + <C>@repolens/mermaid</C> — docs & diagrams</li>
            <li><C>@repolens/llm</C> + <C>@repolens/embeddings</C> + <C>@repolens/search</C> — the AI layer</li>
          </ul>
          <p>
            The single most important design decision is the <strong>one-graph-many-renderers</strong>{" "}
            model. There is one edge type; there is one intermediate representation; and there is no
            duplicated structure to keep in sync.
          </p>
        </Section>

        <Section id="web-app" title="The web app">
          <p>This site is itself a renderer over a <C>RepoGraph</C>. It has five views:</p>
          <ul className="ml-5 list-disc space-y-1">
            <li><strong>Overview</strong> — stack, stats, findings, and top dependencies</li>
            <li><strong>Graph Explorer</strong> — an interactive module dependency graph</li>
            <li><strong>Diagrams</strong> — live Mermaid architecture, dependency, class, and ER diagrams</li>
            <li><strong>Search</strong> — hybrid search running entirely in your browser</li>
            <li><strong>Ask AI</strong> — retrieval-augmented chat with citations</li>
          </ul>
          <p>
            The search and chat run client-side over an embedded graph — no server round-trips,
            works offline.
          </p>
        </Section>

        <Section id="ecosystem" title="Ecosystem">
          <ul className="ml-5 list-disc space-y-2">
            <li>
              <strong>VS Code extension</strong> — right-click to explain a file or the symbol at
              your cursor, generate a dependency diagram, or scan the repository.
            </li>
            <li>
              <strong>GitHub Action</strong> — regenerate documentation on every push, and optionally
              commit it back to the repo.
            </li>
          </ul>
        </Section>

        <Section id="contributing" title="Contributing">
          <p>
            RepoLens is MIT-licensed and open to contributions. The golden rule: parsers and
            analyzers must stay <strong>deterministic</strong> — the model only narrates.
          </p>
          <p>Adding a language is as simple as implementing one interface:</p>
          <Code>{`// packages/parser/src/types.ts
interface LanguageParser {
  readonly id: string
  readonly languages: readonly Language[]
  parse(input: ParseInput): ParsedFile   // → symbols + imports
}`}</Code>
          <p>
            Register it, and the whole pipeline — graph, docs, diagrams, search, security — works for
            that language automatically. See the repository's <C>CONTRIBUTING.md</C> to get started.
          </p>
        </Section>
      </article>

      <nav className="sticky top-8 hidden h-max w-52 shrink-0 lg:block">
        <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
          On this page
        </div>
        <ul className="space-y-1 border-l border-border">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={`-ml-px block border-l-2 py-1 pl-3 text-sm transition-colors ${
                  active === s.id
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-text"
                }`}
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
