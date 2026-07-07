import { fileId } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import type { ParseInput } from "../types.js";
import { PythonParser } from "./python.js";

const parser = new PythonParser();

function parse(path: string, content: string) {
  return parser.parse({ fileId: fileId(path), path, language: "python", content } as ParseInput);
}

describe("PythonParser", () => {
  it("extracts functions with async, signature and docstring", () => {
    const { symbols } = parse(
      "app/auth.py",
      [
        "async def login(email: str, pw: str) -> Session:",
        '    """Authenticate a user and return a session."""',
        "    return Session()",
      ].join("\n"),
    );
    const login = symbols.find((s) => s.name === "login");
    expect(login?.kind).toBe("function");
    expect(login?.isAsync).toBe(true);
    expect(login?.signature).toContain("login(email: str, pw: str) -> Session");
    expect(login?.docstring).toBe("Authenticate a user and return a session.");
  });

  it("distinguishes methods inside classes from module functions", () => {
    const { symbols } = parse(
      "app/service.py",
      [
        "class UserService:",
        '    """Handles users."""',
        "    def find(self, id):",
        "        return id",
        "    async def _private(self):",
        "        pass",
        "",
        "def top_level():",
        "    pass",
      ].join("\n"),
    );
    expect(symbols.find((s) => s.name === "UserService")?.kind).toBe("class");
    const find = symbols.find((s) => s.name === "UserService.find");
    expect(find?.kind).toBe("method");
    expect(find?.visibility).toBe("public");
    expect(symbols.find((s) => s.name === "UserService._private")?.visibility).toBe("private");
    expect(symbols.find((s) => s.name === "top_level")?.kind).toBe("function");
  });

  it("parses absolute and relative imports", () => {
    const { imports } = parse(
      "pkg/app.py",
      [
        "import os",
        "import numpy as np",
        "from .auth import login, logout",
        "from ..db.models import User",
        "from fastapi import FastAPI",
      ].join("\n"),
    );
    const specs = imports.map((i) => i.specifier);
    expect(specs).toContain("os");
    expect(specs).toContain("numpy");
    expect(specs).toContain("./auth"); // relative → path-like for the resolver
    expect(specs).toContain("../db/models");
    expect(specs).toContain("fastapi");
    const auth = imports.find((i) => i.specifier === "./auth");
    expect(auth?.names.map((n) => n.local)).toEqual(["login", "logout"]);
  });

  it("captures module-level constants and multi-line signatures", () => {
    const { symbols } = parse(
      "config.py",
      ["MAX_RETRIES = 5", "def build(", "    a,", "    b,", "):", "    return a"].join("\n"),
    );
    expect(symbols.find((s) => s.name === "MAX_RETRIES")?.kind).toBe("constant");
    const build = symbols.find((s) => s.name === "build");
    expect(build?.signature).toContain("build( a, b, )");
  });
});
