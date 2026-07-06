import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze } from "@repolens/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDefaultAnalyzers, summarizeFindings } from "./index.js";

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-e2e-"));
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, "app", "api", "users", "[id]"), { recursive: true });

  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ name: "demo-api", dependencies: { express: "^4", lodash: "^4" } }),
  );
  writeFileSync(join(root, "pnpm-lock.yaml"), "lockfileVersion: '9.0'\n");
  writeFileSync(join(root, ".env.example"), "DATABASE_URL=\nSTRIPE_SECRET=\n");

  // A planted hardcoded secret + env usage.
  writeFileSync(
    join(root, "src", "config.ts"),
    `export const awsKey = "AKIAIOSFODNN7EXAMPLE";\nexport const db = process.env.DATABASE_URL;\n`,
  );
  // Express routes (express is used → not an unused dependency).
  writeFileSync(
    join(root, "src", "server.ts"),
    `import express from "express";\nconst app = express();\napp.get("/health", () => {});\napp.post("/users/:id", () => {});\n`,
  );
  // Next.js app-router endpoint.
  writeFileSync(
    join(root, "app", "api", "users", "[id]", "route.ts"),
    `export async function GET() {}\nexport async function DELETE() {}\n`,
  );
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("full engine + analyzers", () => {
  it("detects stack, secrets, env, APIs and unused deps together", async () => {
    const { graph } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });

    // Stack
    expect(graph.stack.frameworks.some((f) => f.name === "Express")).toBe(true);
    expect(graph.stack.packageManager).toBe("pnpm");

    // Secrets
    const findings = summarizeFindings(graph);
    expect(findings.bySeverity.critical).toBeGreaterThanOrEqual(1);
    expect(graph.findings.some((f) => f.kind === "hardcoded-secret")).toBe(true);

    // Env — declared in example + used in source, merged into one row.
    const dbUrl = graph.env.find((e) => e.name === "DATABASE_URL");
    expect(dbUrl).toBeDefined();
    expect(dbUrl?.usedIn).toContain("src/config.ts");

    // APIs — express + next endpoints normalised together.
    const routes = graph.apis.map((a) => `${a.method} ${a.path}`);
    expect(routes).toContain("GET /health");
    expect(routes).toContain("POST /users/:id");
    expect(routes).toContain("GET /api/users/:id");

    // Unused dependency — lodash declared but never imported.
    expect(graph.findings.some((f) => f.title.includes('"lodash"'))).toBe(true);
    expect(graph.findings.some((f) => f.title.includes('"express"'))).toBe(false);
  });
});
