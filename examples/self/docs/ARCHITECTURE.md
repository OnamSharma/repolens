# Architecture

This document is generated from the RepoLens knowledge graph: 166 files, 413 symbols and 265 edges across 41 modules.

## System overview

```mermaid
flowchart TB
  classDef g0 fill:#161a24,stroke:#3987e5,stroke-width:1px,color:#e6e9f0;
  classDef g1 fill:#161a24,stroke:#199e70,stroke-width:1px,color:#e6e9f0;
  subgraph apps["apps"]
  direction TB
    apps_cli_src["src"]:::g1
    apps_docs_web_app["app"]:::g1
    apps_docs_web_app_graph["graph"]:::g1
    apps_docs_web_app_search["search"]:::g1
    apps_docs_web_components["components"]:::g1
    apps_docs_web_components_graph["graph"]:::g1
    apps_docs_web_lib["lib"]:::g1
    apps_vscode_extension_src["src"]:::g1
  end
  subgraph packages["packages"]
  direction TB
    packages_analyzer_src["src"]:::g0
    packages_analyzer_src_analyzers["analyzers"]:::g0
    packages_core_src["src"]:::g0
    packages_embeddings_src["src"]:::g0
    packages_generator_src["src"]:::g0
    packages_generator_src_pages["pages"]:::g0
    packages_graph_src["src"]:::g0
    packages_llm_src["src"]:::g0
    packages_llm_src_providers["providers"]:::g0
    packages_mermaid_src["src"]:::g0
    packages_parser_src["src"]:::g0
    packages_parser_src_languages["languages"]:::g0
    packages_search_src["src"]:::g0
    packages_shared_src["src"]:::g0
    packages_shared_src_schema["schema"]:::g0
  end
  apps_docs_web_components --> apps_docs_web_components_graph
  packages_analyzer_src_analyzers --> packages_analyzer_src
  packages_analyzer_src --> packages_analyzer_src_analyzers
  packages_generator_src --> packages_generator_src_pages
  packages_generator_src_pages --> packages_generator_src
  packages_llm_src_providers --> packages_llm_src
  packages_llm_src --> packages_llm_src_providers
  packages_parser_src --> packages_parser_src_languages
  packages_parser_src_languages --> packages_parser_src
  packages_shared_src --> packages_shared_src_schema
```

## Module dependencies

Import relationships aggregated to module level (edge labels show import counts).

```mermaid
flowchart LR
  classDef g0 fill:#161a24,stroke:#3987e5,stroke-width:1px,color:#e6e9f0;
  classDef g1 fill:#161a24,stroke:#199e70,stroke-width:1px,color:#e6e9f0;
  packages_analyzer_src["packages/analyzer/src"]:::g0
  packages_analyzer_src_analyzers["packages/analyzer/src/analyzers"]:::g0
  packages_analyzer_src -->|14| packages_analyzer_src_analyzers
  packages_generator_src["packages/generator/src"]:::g0
  packages_generator_src_pages["packages/generator/src/pages"]:::g0
  packages_generator_src -->|12| packages_generator_src_pages
  packages_generator_src_pages -->|12| packages_generator_src
  packages_shared_src["packages/shared/src"]:::g0
  packages_shared_src_schema["packages/shared/src/schema"]:::g0
  packages_shared_src -->|10| packages_shared_src_schema
  packages_llm_src_providers["packages/llm/src/providers"]:::g0
  packages_llm_src["packages/llm/src"]:::g0
  packages_llm_src_providers -->|8| packages_llm_src
  packages_llm_src -->|8| packages_llm_src_providers
  packages_analyzer_src_analyzers -->|5| packages_analyzer_src
  packages_parser_src["packages/parser/src"]:::g0
  packages_parser_src_languages["packages/parser/src/languages"]:::g0
  packages_parser_src -->|3| packages_parser_src_languages
  apps_docs_web_components["apps/docs-web/components"]:::g1
  apps_docs_web_components_graph["apps/docs-web/components/graph"]:::g1
  apps_docs_web_components -->|2| apps_docs_web_components_graph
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
