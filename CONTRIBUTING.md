# Contributing to RepoLens

Thanks for helping build the smartest documentation generator. 🔎

## Setup

```bash
corepack enable
pnpm install
pnpm run build
pnpm run test
```

Requires Node ≥ 20 and pnpm 9.

## Repository layout

RepoLens is a Turborepo monorepo. Everything is a renderer over one shared IR,
the **RepoGraph** (`packages/shared`). See [ARCHITECTURE.md](./ARCHITECTURE.md).

```
packages/  shared · parser · graph · core · analyzer · generator ·
           mermaid · llm · embeddings · search · github-action
apps/      cli (@onamsharma/repolens) · docs-web · vscode-extension
```

## Golden rules

1. **Deterministic-first, AI-optional.** Parsers and analyzers must produce
   reproducible facts with **zero AI**. The LLM only narrates already-extracted
   facts — it never invents structure. Every feature must work offline.
2. **One graph, many renderers.** Add a new capability as a renderer/query over
   the RepoGraph, not as a parallel data structure.
3. **Everything is testable.** New analyzers/parsers ship with Vitest tests.

## Adding a language

Implement the `LanguageParser` interface (`packages/parser/src/types.ts`) and
register it in the default registry. The pipeline (graph, docs, search,
security) works automatically once symbols and imports are produced.

## Before opening a PR

```bash
pnpm run lint
pnpm run build
pnpm run test
```

## Commit style

Conventional commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).

## License

By contributing you agree your contributions are licensed under the MIT License.
