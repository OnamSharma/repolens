# Architecture

This document is generated from the RepoLens knowledge graph: 164 files, 402 symbols and 262 edges across 40 modules.

## System overview

```mermaid
flowchart TB
  subgraph n_["."]
    n_["."]
  end
  subgraph claude[".claude"]
    claude[".claude"]
  end
  subgraph github[".github"]
    github_workflows["workflows"]
  end
  subgraph apps["apps"]
    apps_cli["cli"]
    apps_cli_src["src"]
    apps_docs_web["docs-web"]
    apps_docs_web_app["app"]
    apps_docs_web_app_graph["graph"]
    apps_docs_web_app_search["search"]
    apps_docs_web_components["components"]
    apps_docs_web_data["data"]
    apps_docs_web_lib["lib"]
    apps_vscode_extension["vscode-extension"]
    apps_vscode_extension_src["src"]
  end
  subgraph packages["packages"]
    packages_analyzer["analyzer"]
    packages_analyzer_src["src"]
    packages_analyzer_src_analyzers["analyzers"]
    packages_core["core"]
    packages_core_src["src"]
    packages_embeddings["embeddings"]
    packages_embeddings_src["src"]
    packages_generator["generator"]
    packages_generator_src["src"]
    packages_generator_src_pages["pages"]
    packages_github_action["github-action"]
    packages_graph["graph"]
    packages_graph_src["src"]
    packages_llm["llm"]
    packages_llm_src["src"]
    packages_llm_src_providers["providers"]
    packages_mermaid["mermaid"]
    packages_mermaid_src["src"]
    packages_parser["parser"]
    packages_parser_src["src"]
    packages_parser_src_languages["languages"]
    packages_search["search"]
    packages_search_src["src"]
    packages_shared["shared"]
    packages_shared_src["src"]
    packages_shared_src_schema["schema"]
  end
  packages_analyzer_src_analyzers --> packages_analyzer_src
  packages_analyzer_src --> packages_analyzer_src_analyzers
  packages_generator_src --> packages_generator_src_pages
  packages_generator_src_pages --> packages_generator_src
  packages_llm_src --> packages_llm_src_providers
  packages_llm_src_providers --> packages_llm_src
  packages_parser_src --> packages_parser_src_languages
  packages_parser_src_languages --> packages_parser_src
  packages_shared_src --> packages_shared_src_schema
```

## Module dependencies

Import relationships aggregated to module level (edge labels show import counts).

```mermaid
flowchart LR
  packages_analyzer_src["packages/analyzer/src"]
  packages_analyzer_src_analyzers["packages/analyzer/src/analyzers"]
  packages_analyzer_src -->|14| packages_analyzer_src_analyzers
  packages_generator_src["packages/generator/src"]
  packages_generator_src_pages["packages/generator/src/pages"]
  packages_generator_src -->|12| packages_generator_src_pages
  packages_generator_src_pages -->|12| packages_generator_src
  packages_shared_src["packages/shared/src"]
  packages_shared_src_schema["packages/shared/src/schema"]
  packages_shared_src -->|10| packages_shared_src_schema
  packages_llm_src["packages/llm/src"]
  packages_llm_src_providers["packages/llm/src/providers"]
  packages_llm_src -->|8| packages_llm_src_providers
  packages_llm_src_providers -->|8| packages_llm_src
  packages_analyzer_src_analyzers -->|5| packages_analyzer_src
  packages_parser_src["packages/parser/src"]
  packages_parser_src_languages["packages/parser/src/languages"]
  packages_parser_src -->|3| packages_parser_src_languages
  packages_parser_src_languages -->|2| packages_parser_src
```

## Modules

| Module | Purpose | Files | Cohesion |
| --- | --- | --- | --- |
| `.` | — | 14 | 100% |
| `packages/core/src` | — | 12 | 100% |
| `packages/shared/src/schema` | Schema and validation definitions | 10 | 100% |
| `packages/analyzer/src/analyzers` | — | 7 | 0% |
| `packages/mermaid/src` | — | 7 | 100% |
| `packages/generator/src` | — | 6 | 33% |
| `packages/generator/src/pages` | Page-level route components | 6 | 0% |
| `packages/graph/src` | — | 6 | 100% |
| `apps/docs-web` | — | 5 | 100% |
| `packages/analyzer/src` | — | 5 | 13% |
| `packages/embeddings/src` | — | 5 | 100% |
| `packages/llm/src` | — | 5 | 27% |
| `packages/search/src` | — | 5 | 100% |
| `apps/cli` | — | 4 | 100% |
| `packages/llm/src/providers` | — | 4 | 0% |
| `packages/parser/src` | — | 4 | 57% |
| `packages/parser/src/languages` | — | 4 | 0% |
| `packages/shared/src` | — | 4 | 23% |
| `.github/workflows` | — | 3 | 100% |
| `apps/docs-web/app` | Application entry and top-level routing | 3 | 100% |
| `apps/vscode-extension` | — | 3 | 100% |
| `packages/analyzer` | — | 3 | 100% |
| `packages/core` | — | 3 | 100% |
| `packages/embeddings` | — | 3 | 100% |
| `packages/generator` | — | 3 | 100% |

## Most-depended-on files

Files with the highest fan-in — changing these has the widest blast radius.

| File | Fan-in | Fan-out |
| --- | --- | --- |
| `packages/generator/src/types.ts` | 8 | 0 |
| `packages/generator/src/md.ts` | 7 | 0 |
| `packages/analyzer/src/util.ts` | 6 | 2 |
| `packages/llm/src/types.ts` | 6 | 0 |
| `packages/shared/src/schema/primitives.ts` | 6 | 1 |
| `packages/mermaid/src/util.ts` | 5 | 0 |
| `packages/core/src/analyzer-types.ts` | 4 | 1 |
| `packages/llm/src/http.ts` | 4 | 1 |
