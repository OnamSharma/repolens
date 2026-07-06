import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyze } from "./engine.js";
import { summarize } from "./summary.js";

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-"));
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, "node_modules", "left-pad"), { recursive: true });

  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "fixture-app" }));
  writeFileSync(join(root, ".gitignore"), "ignored/\n");
  mkdirSync(join(root, "ignored"), { recursive: true });
  writeFileSync(join(root, "ignored", "secret.ts"), "export const x = 1;");
  // Should be skipped (inside node_modules).
  writeFileSync(join(root, "node_modules", "left-pad", "index.js"), "module.exports = 1;");

  writeFileSync(
    join(root, "src", "index.ts"),
    `import { login } from "./auth";\nimport React from "react";\nlogin("a", "b");\n`,
  );
  writeFileSync(
    join(root, "src", "auth.ts"),
    `/** Log a user in. */\nexport async function login(email: string, pw: string) {\n  return { email };\n}\n`,
  );
  writeFileSync(join(root, "src", "orphan.ts"), `export const dead = 42;\n`);
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("analyze (end-to-end)", () => {
  it("scans, parses and builds a validated RepoGraph", async () => {
    const { graph, diagnostics } = await analyze({ root });

    expect(diagnostics).toEqual([]);
    expect(graph.meta.name).toBe("fixture-app");

    const paths = graph.files.map((f) => f.path);
    expect(paths).toContain("src/index.ts");
    expect(paths).toContain("src/auth.ts");
    // Ignored + node_modules must not appear.
    expect(paths).not.toContain("ignored/secret.ts");
    expect(paths.some((p) => p.includes("node_modules"))).toBe(false);

    // The login symbol was extracted with its docstring.
    const login = graph.symbols.find((s) => s.name === "login");
    expect(login?.docstring).toBe("Log a user in.");

    // Internal import edge index → auth, plus external react edge.
    expect(
      graph.edges.some((e) => e.from === "src/index.ts" && e.to === "src/auth.ts"),
    ).toBe(true);
    expect(graph.edges.some((e) => e.external && e.to === "react")).toBe(true);
  });

  it("produces a summary with external deps and dead-code detection", async () => {
    const { graph } = await analyze({ root });
    const summary = summarize(graph);

    expect(summary.languages).toContain("typescript");
    expect(summary.topExternalDependencies.some((d) => d.name === "react")).toBe(true);
    expect(summary.unusedFiles).toContain("src/orphan.ts");
    expect(summary.counts.files).toBeGreaterThanOrEqual(3);
  });
});
