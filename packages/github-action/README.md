# RepoLens GitHub Action

Generate documentation, architecture diagrams and a security report for your
repository on every push — powered by [RepoLens](../../README.md).

## Usage

```yaml
name: Docs
on:
  push:
    branches: [main]

jobs:
  docs:
    runs-on: ubuntu-latest
    permissions:
      contents: write # only needed when commit: true
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: OnamSharma/repolens/packages/github-action@main
        with:
          path: .
          output: .
          commit: "true"
```

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `path` | `.` | Repository path to analyze |
| `output` | `.` | Where to write `README.md` + `docs/` |
| `version` | `latest` | `@onamsharma/repolens` version/dist-tag to run |
| `commit` | `false` | Commit generated docs back to the repo |
| `commit-message` | `docs: update generated documentation [skip ci]` | Commit message when `commit: true` |

The action is deterministic and needs **no API key** — it runs the offline
generator. Set an LLM provider key (e.g. `OPENAI_API_KEY`) in the job `env` to
enable AI-enriched prose in a future release.
