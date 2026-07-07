import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { analyze } from "./engine.js";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-cache-"));
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "cache-demo" }));
  writeFileSync(join(root, "src", "a.ts"), "export function alpha() {}\n");
  writeFileSync(join(root, "src", "b.ts"), "export function beta() {}\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("incremental cache", () => {
  it("serves unchanged files from cache on the second run", async () => {
    const first = await analyze({ root, cache: true });
    expect(first.cacheHits).toBe(0); // cold

    const second = await analyze({ root, cache: true });
    expect(second.cacheHits).toBe(first.graph.files.length); // all reused
    expect(second.graph.meta.counts.symbols).toBe(first.graph.meta.counts.symbols);
  });

  it("re-parses a file when its contents change", async () => {
    await analyze({ root, cache: true });
    // Change size so the (mtime,size) key definitely differs.
    writeFileSync(join(root, "src", "a.ts"), "export function alphaRenamed() {}\nexport const X = 1;\n");

    const run = await analyze({ root, cache: true });
    expect(run.cacheHits).toBeLessThan(run.graph.files.length);
    expect(run.graph.symbols.some((s) => s.name === "alphaRenamed")).toBe(true);
    expect(run.graph.symbols.some((s) => s.name === "alpha")).toBe(false);
  });

  it("does not read or write the cache when disabled", async () => {
    const run = await analyze({ root }); // cache defaults to false
    expect(run.cacheHits).toBe(0);
  });
});
