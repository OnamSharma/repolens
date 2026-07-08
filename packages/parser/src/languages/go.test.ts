import { fileId } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import type { ParseInput } from "../types.js";
import { GoParser } from "./go.js";

const parser = new GoParser();

function parse(path: string, content: string) {
  return parser.parse({ fileId: fileId(path), path, language: "go", content } as ParseInput);
}

describe("GoParser", () => {
  it("extracts functions with signatures, docstrings and export visibility", () => {
    const { symbols } = parse(
      "server/auth.go",
      [
        "package server",
        "",
        "// Login authenticates a user and returns a session.",
        "func Login(email string, pw string) (*Session, error) {",
        "\treturn nil, nil",
        "}",
        "",
        "func helper() {}",
      ].join("\n"),
    );
    const login = symbols.find((s) => s.name === "Login");
    expect(login?.kind).toBe("function");
    expect(login?.visibility).toBe("public");
    expect(login?.signature).toContain("Login(email string, pw string) (*Session, error)");
    expect(login?.docstring).toBe("Login authenticates a user and returns a session.");
    expect(symbols.find((s) => s.name === "helper")?.visibility).toBe("private");
  });

  it("extracts methods with their receiver type", () => {
    const { symbols } = parse(
      "server/handler.go",
      ["package server", "func (s *Server) Handle(w http.ResponseWriter) {", "}"].join("\n"),
    );
    const m = symbols.find((s) => s.name === "Server.Handle");
    expect(m?.kind).toBe("method");
    expect(m?.visibility).toBe("public");
  });

  it("extracts structs, interfaces and type aliases", () => {
    const { symbols } = parse(
      "model/user.go",
      [
        "package model",
        "type User struct {",
        "\tID int",
        "}",
        "type Store interface {",
        "\tGet(id int) *User",
        "}",
        "type ID = int64",
      ].join("\n"),
    );
    expect(symbols.find((s) => s.name === "User")?.kind).toBe("class");
    expect(symbols.find((s) => s.name === "Store")?.kind).toBe("interface");
    expect(symbols.find((s) => s.name === "ID")?.kind).toBe("type");
  });

  it("parses single and grouped imports", () => {
    const { imports } = parse(
      "main.go",
      [
        "package main",
        'import "fmt"',
        "import (",
        '\t"net/http"',
        '\tm "github.com/gin-gonic/gin"',
        '\t_ "github.com/lib/pq"',
        ")",
      ].join("\n"),
    );
    const specs = imports.map((i) => i.specifier);
    expect(specs).toContain("fmt");
    expect(specs).toContain("net/http");
    expect(specs).toContain("github.com/gin-gonic/gin");
    expect(imports.find((i) => i.specifier === "github.com/gin-gonic/gin")?.names[0]?.local).toBe("m");
  });

  it("handles grouped const/type/var blocks", () => {
    const { symbols } = parse(
      "config.go",
      ["package config", "const (", "\tMaxRetries = 5", "\ttimeout    = 30", ")"].join("\n"),
    );
    expect(symbols.find((s) => s.name === "MaxRetries")?.kind).toBe("constant");
    expect(symbols.find((s) => s.name === "MaxRetries")?.visibility).toBe("public");
    expect(symbols.find((s) => s.name === "timeout")?.visibility).toBe("private");
  });
});
