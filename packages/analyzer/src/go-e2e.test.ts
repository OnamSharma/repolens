import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze } from "@repolens/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDefaultAnalyzers } from "./index.js";

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-go-"));
  mkdirSync(join(root, "internal"), { recursive: true });

  writeFileSync(
    join(root, "go.mod"),
    [
      "module github.com/demo/app",
      "go 1.22",
      "require (",
      "\tgithub.com/gin-gonic/gin v1.10.0",
      "\tgorm.io/gorm v1.25.0",
      ")",
    ].join("\n"),
  );
  writeFileSync(
    join(root, "internal", "user.go"),
    ["package internal", "", "// User is an account.", "type User struct {", "\tID int", "}"].join("\n"),
  );
  writeFileSync(
    join(root, "main.go"),
    [
      "package main",
      "",
      'import (',
      '\t"github.com/gin-gonic/gin"',
      ")",
      "",
      "// GetUser returns a user by id.",
      "func GetUser(c *gin.Context) {}",
      "",
      "func main() {",
      "\tr := gin.Default()",
      '\tr.GET("/users/:id", GetUser)',
      '\tr.POST("/users", GetUser)',
      "}",
    ].join("\n"),
  );
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("Go repo (end-to-end)", () => {
  it("parses symbols, detects the Go stack, routes and dependencies", async () => {
    const { graph, diagnostics } = await analyze({ root }, { analyzers: createDefaultAnalyzers() });
    expect(diagnostics).toEqual([]);

    // Symbols across files.
    expect(graph.symbols.some((s) => s.name === "GetUser" && s.kind === "function")).toBe(true);
    expect(graph.symbols.some((s) => s.name === "User" && s.kind === "class")).toBe(true);

    // Stack from go.mod.
    expect(graph.stack.packageManager).toBe("go");
    expect(graph.stack.frameworks.some((f) => f.name === "Gin")).toBe(true);
    expect(graph.stack.orms.some((o) => o.name === "GORM")).toBe(true);

    // Gin routes.
    const routes = graph.apis.map((a) => `${a.method} ${a.path}`);
    expect(routes).toContain("GET /users/:id");
    expect(routes).toContain("POST /users");

    // External dependency edge.
    expect(graph.edges.some((e) => e.external && e.to === "github.com/gin-gonic/gin")).toBe(true);
  });
});
