# RepoLens

**The AI-powered documentation and codebase intelligence platform.**

> Not another doc generator. RepoLens compiles your repository into a semantic
> knowledge graph (`RepoGraph`) and renders documentation, diagrams, dependency
> maps, security reports and an AI chat over it — all from one understanding.

```bash
npx docgen-ai .
```

## Why it's different

Most tools transform `code → text`. RepoLens works like a compiler:

```
  code  ──▶  RepoGraph  ──▶  Insights  ──▶  Renderers
 (parse)     (understand)     (reason)      (README / site / diagrams / chat)
```

Every output — README, Mermaid diagrams, dependency graph, security report,
AI chat — is a **renderer over one shared model of the repo**. Improve parsing
once, and every output improves.

## Principles

- **Deterministic-first, AI-optional.** The analyzer produces reproducible
  facts with zero AI. The LLM only narrates already-extracted facts — it never
  invents structure. `docgen .` with no API key still produces a full, accurate
  site.
- **Local-first AI.** Ollama by default (free, private). Cloud providers
  (OpenAI / Claude / Gemini / OpenRouter) are opt-in.
- **One graph, many renderers.** React Flow, Mermaid, dead-code and
  circular-dependency detection are all queries over the same edge graph.

## Status

Phase A (in progress): `shared` + `core` + `parser` + `graph` for TypeScript /
JavaScript. See [ARCHITECTURE.md](./ARCHITECTURE.md).

## Packages

| Package | Responsibility |
| --- | --- |
| `@repolens/shared` | Types (`RepoGraph`), zod schemas, logger, errors |
| `@repolens/core` | Orchestration engine, config, cache, plugin host |
| `@repolens/parser` | Tree-sitter / TS Compiler API / Babel → symbols |
| `@repolens/graph` | Builds & queries the edge graph |
| `@repolens/cli` | `docgen` command |

## Ecosystem

- **CLI** — `docgen scan · analyze · security · build · ask · search`
- **Web app** — interactive site (`apps/docs-web`): overview, React Flow graph
  explorer, in-browser search
- **VS Code extension** (`apps/vscode-extension`) — explain file/symbol,
  generate dependency diagrams, scan repository
- **GitHub Action** (`packages/github-action`) — regenerate docs on every push

## Languages

TypeScript · JavaScript · Python — across scan, docs, diagrams, search, RAG and
security.

## License

MIT

