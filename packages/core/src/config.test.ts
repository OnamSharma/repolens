import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadProjectConfig } from "./config.js";
import { analyze } from "./engine.js";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "repolens-cfg-"));
  writeFileSync(join(root, "keep.ts"), "export const keep = 1;\n");
  writeFileSync(join(root, "drop.ts"), "export const drop = 2;\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("project config file", () => {
  it("loads repolens.config.json", async () => {
    writeFileSync(join(root, "repolens.config.json"), JSON.stringify({ ignore: ["drop.ts"] }));
    const cfg = await loadProjectConfig(root);
    expect(cfg.ignore).toEqual(["drop.ts"]);
  });

  it("applies file-config ignore patterns during analysis", async () => {
    writeFileSync(join(root, "repolens.config.json"), JSON.stringify({ ignore: ["drop.ts"] }));
    const { graph } = await analyze({ root });
    const paths = graph.files.map((f) => f.path);
    expect(paths).toContain("keep.ts");
    expect(paths).not.toContain("drop.ts");
  });

  it("honours respectGitignore:false from the config file", async () => {
    writeFileSync(join(root, ".gitignore"), "drop.ts\n");
    writeFileSync(join(root, "repolens.config.json"), JSON.stringify({ respectGitignore: false }));
    // Caller does NOT specify respectGitignore, so the config value must win.
    const { graph } = await analyze({ root });
    const paths = graph.files.map((f) => f.path);
    expect(paths).toContain("drop.ts"); // .gitignore not applied
  });

  it("lets explicit options override the config file", async () => {
    // Config enables cache; the caller can still force it off.
    writeFileSync(join(root, "repolens.config.json"), JSON.stringify({ cache: true }));
    const run = await analyze({ root, cache: false });
    expect(run.cacheHits).toBe(0); // cache disabled → nothing served from cache
  });
});
