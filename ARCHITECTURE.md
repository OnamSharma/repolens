# RepoLens Architecture

## The core idea

Most documentation generators are **transformers** (`code → text`): walk an AST,
print what you see. RepoLens is a **compiler with a knowledge graph in the
middle**:

```
  code  ──▶  RepoGraph  ──▶  Insights  ──▶  Renderers
 (parse)     (understand)     (reason)      (README / site / diagrams / chat)
```

Every capability — README, Mermaid diagrams, dependency graph, security report,
AI chat — is a **renderer over one shared semantic model of the repo**
(`RepoGraph`). Improve parsing once, and every output improves.

## Principles

1. **Deterministic-first, AI-optional.** The scanner, parser, graph builder and
   analyzers produce **facts** with zero AI, so they are 100% reproducible and
   unit-testable. The LLM only ever narrates already-extracted facts — it never
   invents structure. `docgen .` with no API key still produces a full, accurate
   site.
2. **One graph, many renderers.** There is a single discriminated `Edge` type.
   Dependency graphs, dead-code detection, circular-dependency detection and
   Mermaid diagrams are all *queries over the same edge relation*, never
   separate graphs.
3. **Local-first AI.** Ollama by default; cloud providers (OpenAI / Claude /
   Gemini / OpenRouter) are opt-in.
4. **Pure, parallelisable parsing.** Parsers see one file at a time and never
   touch the filesystem, so parsing scales across worker threads and huge repos.

## The IR: `RepoGraph`

Defined and validated by zod in `@repolens/shared` (zod is the single source of
truth; TypeScript types are inferred). Fully JSON-serialisable and re-validated
on load, so plugins can only ever produce well-formed graphs.

| Field | Meaning |
| --- | --- |
| `meta` | Root, project name, languages, schema version, counts |
| `files` | Discovered files (path, language, role, LOC, content hash) |
| `symbols` | Functions, classes, components, hooks, routes, models… |
| `edges` | One discriminated relation: imports/calls/renders/reads-env/… |
| `modules` | Directories with inferred purpose and cohesion |
| `stack` | Detected frameworks, DB, ORM, CI, cloud, Docker |
| `apis` | Normalized REST/GraphQL/tRPC/FastAPI endpoints |
| `data` | Normalized ORM entities → tables/relations/indexes |
| `env` | Environment variables with usage sites |
| `findings` | Unified security + dead-code + dependency findings |

## Package tiers

Arrows mean "may import". Lower tiers never depend on higher ones.

```
shared ──▶ core ──▶ parser ──▶ graph ──▶ (analyzer, generator, llm, …)
                                   └────────────▶ apps/cli, apps/api, apps/docs-web
```

| Package | Responsibility | AI? |
| --- | --- | --- |
| `@repolens/shared` | `RepoGraph` schema, ids, logger, errors | no |
| `@repolens/parser` | TS Compiler API → symbols + raw imports | no |
| `@repolens/graph` | Resolve imports → edges; cycles, dead code, stats | no |
| `@repolens/core` | Scan → parse → build graph; summaries | no |
| `@repolens/cli` | `docgen` / `@onamsharma/repolens` command | no (yet) |

## Pipeline

`scan → read → parse → build graph → (analyze → embed → generate → render)`

Phase A implements the first three stages plus graph building. Each stage is
designed to be cached by content hash for near-instant incremental re-runs.

## Determinism guarantees

- Symbol ids are content-addressed (`path#name@line~hash`) so two runs over the
  same source produce identical graphs.
- Paths are normalised to POSIX so ids are platform-independent (works the same
  on Windows and Linux).
- The engine re-validates the assembled graph against the schema before
  returning it.

## Status

**Phase A complete:** `shared`, `parser`, `graph`, `core`, `cli` for
TypeScript/JavaScript. The CLI successfully analyses RepoLens's own source. See
the roadmap in the project brief for Phases B–F (analyzers, offline generator,
AI layer, web app, ecosystem).
