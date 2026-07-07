# Security & code health

RepoLens found **8** issue(s). These are deterministic, reproducible findings — the value is redacted for any detected secret.

## Summary

| Severity | Count |
| --- | --- |
| 🔵 low | 8 |

## Findings

| Severity | Issue | Location | Recommendation |
| --- | --- | --- | --- |
| 🔵 low | Possibly unused source file | `apps/docs-web/app/graph/page.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/app/layout.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/app/page.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/app/search/page.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/components/GraphExplorer.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/components/SearchPanel.tsx` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/docs-web/lib/graph.ts` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
| 🔵 low | Possibly unused source file | `apps/vscode-extension/src/extension.ts` | Confirm it is unreachable (not a dynamic import or entry point), then remove it. |
