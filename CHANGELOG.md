# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Go language support** — a dependency-free Go parser (functions, methods with
  receivers, structs, interfaces, type aliases, constants), plus `go.mod` stack
  detection (Gin, Echo, Fiber, chi, Gorilla, GORM…) and Go router API detection.
- Web app: command palette (⌘K), a Symbols explorer, an in-depth Guide page,
  and richer graph interactions (arrows, hover-preview, keyboard).

## [0.1.0] - 2026-07-08

The first public release of RepoLens.

### Added

- **CLI (`@onamsharma/repolens`)** — `scan`, `analyze`, `build`, `security`, `ask`,
  `search`, and `init` commands. Self-contained bundle; runs via `npx`.
- **Languages** — TypeScript, JavaScript, and Python, behind a single
  `LanguageParser` interface.
- **RepoGraph engine** — deterministic scan → parse → graph pipeline with a
  zod-validated intermediate representation; incremental content-hash cache
  (`--cache`) for near-instant re-runs.
- **Analyzers (zero-AI)** — stack/framework detection, hardcoded-secret and
  security scanning (injection, XSS, unsafe eval), environment variables, API
  endpoints (Express, Fastify, Next.js, FastAPI, Flask), Prisma models,
  circular dependencies, dead code, and unused dependencies.
- **Documentation generator** — README, architecture, API, environment,
  database, and security docs with auto-generated Mermaid diagrams (offline).
- **AI layer (local-first)** — provider abstraction (Ollama, OpenAI, Anthropic,
  Gemini, OpenRouter), offline embeddings + hybrid search, and
  retrieval-augmented chat over the repository.
- **Web app** — Next.js site with an overview, an interactive graph explorer,
  live Mermaid diagrams, in-browser search, and AI chat.
- **Ecosystem** — VS Code extension and a GitHub Action for docs on every push.
- Project config via `repolens.config.json`.

[Unreleased]: https://github.com/OnamSharma/repolens/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/OnamSharma/repolens/releases/tag/v0.1.0
