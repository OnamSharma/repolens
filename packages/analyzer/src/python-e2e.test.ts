import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze } from "@repolens/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDefaultAnalyzers } from "./index.js";

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-py-"));
  mkdirSync(join(root, "app"), { recursive: true });

  writeFileSync(join(root, "requirements.txt"), "fastapi==0.110\nsqlalchemy==2.0\npsycopg2\n");
  writeFileSync(
    join(root, "app", "db.py"),
    ['"""Database helpers."""', "import os", "", "DATABASE_URL = os.environ['DATABASE_URL']", ""].join("\n"),
  );
  writeFileSync(
    join(root, "app", "main.py"),
    [
      "from fastapi import FastAPI",
      "from .db import DATABASE_URL",
      "",
      "app = FastAPI()",
      "",
      "@app.get('/users/{user_id}')",
      "async def get_user(user_id: int):",
      '    """Return a single user."""',
      "    return {'id': user_id}",
      "",
      "@app.post('/users')",
      "def create_user():",
      "    return {}",
    ].join("\n"),
  );
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Python repo (end-to-end)", () => {
  it("parses symbols, resolves relative imports, detects stack, APIs and env", async () => {
    const { graph, diagnostics } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
    expect(diagnostics).toEqual([]);

    // Symbols
    expect(graph.symbols.some((s) => s.name === "get_user" && s.isAsync)).toBe(true);
    expect(graph.symbols.some((s) => s.name === "create_user")).toBe(true);

    // Relative import `.db` resolved to an internal edge.
    expect(
      graph.edges.some((e) => e.from === "app/main.py" && e.to === "app/db.py" && !e.external),
    ).toBe(true);
    // Absolute import fastapi is external.
    expect(graph.edges.some((e) => e.external && e.to === "fastapi")).toBe(true);

    // Stack from requirements.txt
    expect(graph.stack.frameworks.some((f) => f.name === "FastAPI")).toBe(true);
    expect(graph.stack.orms.some((o) => o.name === "SQLAlchemy")).toBe(true);

    // FastAPI routes with normalized path params.
    const routes = graph.apis.map((a) => `${a.method} ${a.path}`);
    expect(routes).toContain("GET /users/:user_id");
    expect(routes).toContain("POST /users");

    // Env usage detected.
    expect(graph.env.some((e) => e.name === "DATABASE_URL")).toBe(true);
  });
});
