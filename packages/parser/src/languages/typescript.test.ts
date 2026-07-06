import { fileId } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import type { ParseInput } from "../types.js";
import { TypeScriptParser } from "./typescript.js";

const parser = new TypeScriptParser();

function parse(path: string, content: string, language: ParseInput["language"] = "typescript") {
  return parser.parse({ fileId: fileId(path), path, language, content });
}

describe("TypeScriptParser", () => {
  it("extracts functions with signatures, async and docstrings", () => {
    const { symbols } = parse(
      "src/auth.ts",
      `/** Authenticate a user. */
export async function login(email: string, pw: string): Promise<Session> {
  return {} as Session;
}`,
    );
    const login = symbols.find((s) => s.name === "login");
    expect(login).toBeDefined();
    expect(login?.kind).toBe("function");
    expect(login?.isAsync).toBe(true);
    expect(login?.visibility).toBe("public");
    expect(login?.signature).toContain("login(email: string, pw: string): Promise<Session>");
    expect(login?.docstring).toBe("Authenticate a user.");
  });

  it("classifies React components and hooks", () => {
    const { symbols } = parse(
      "src/Button.tsx",
      `export function Button() { return <button/>; }
export const Card = () => <div/>;
export function useToggle() { return [true, () => {}]; }`,
      "tsx",
    );
    expect(symbols.find((s) => s.name === "Button")?.kind).toBe("component");
    expect(symbols.find((s) => s.name === "Card")?.kind).toBe("component");
    expect(symbols.find((s) => s.name === "useToggle")?.kind).toBe("hook");
  });

  it("extracts classes and their public methods", () => {
    const { symbols } = parse(
      "src/service.ts",
      `export class UserService {
  async find(id: string) { return id; }
}`,
    );
    expect(symbols.find((s) => s.name === "UserService")?.kind).toBe("class");
    const method = symbols.find((s) => s.name === "UserService.find");
    expect(method?.kind).toBe("method");
    expect(method?.isAsync).toBe(true);
    expect(method?.visibility).toBe("public");
  });

  it("captures ESM imports, namespace, default and named", () => {
    const { imports } = parse(
      "src/app.ts",
      `import React from "react";
import * as utils from "./utils";
import { z as zod } from "zod";
export { helper } from "./helpers";`,
    );
    const specifiers = imports.map((i) => i.specifier);
    expect(specifiers).toEqual(["react", "./utils", "zod", "./helpers"]);
    const zImport = imports.find((i) => i.specifier === "zod");
    expect(zImport?.names).toEqual([{ imported: "z", local: "zod" }]);
    const nsImport = imports.find((i) => i.specifier === "./utils");
    expect(nsImport?.names).toEqual([{ imported: "*", local: "utils" }]);
  });

  it("captures CommonJS require", () => {
    const { imports } = parse("src/legacy.js", `const fs = require("fs");`, "javascript");
    expect(imports[0]?.specifier).toBe("fs");
    expect(imports[0]?.names[0]?.local).toBe("fs");
  });

  it("distinguishes constants from variables and enums/interfaces/types", () => {
    const { symbols } = parse(
      "src/model.ts",
      `export const MAX = 10;
export interface User { id: string }
export type Id = string;
export enum Role { Admin, User }`,
    );
    expect(symbols.find((s) => s.name === "MAX")?.kind).toBe("constant");
    expect(symbols.find((s) => s.name === "User")?.kind).toBe("interface");
    expect(symbols.find((s) => s.name === "Id")?.kind).toBe("type");
    expect(symbols.find((s) => s.name === "Role")?.kind).toBe("enum");
  });
});
