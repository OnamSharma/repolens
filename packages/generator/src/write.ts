import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { GenerateResult } from "./generate.js";

/**
 * Write a generated documentation set to disk under `outRoot`. Creates parent
 * directories as needed and emits a machine-readable `docs/manifest.json` for
 * the docs website to consume.
 */
export async function writeDocs(result: GenerateResult, outRoot: string): Promise<string[]> {
  const written: string[] = [];

  for (const file of result.files) {
    const target = join(outRoot, file.path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.content, "utf8");
    written.push(file.path);
  }

  const manifestPath = join(outRoot, "docs", "manifest.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify(result.manifest, null, 2), "utf8");
  written.push("docs/manifest.json");

  return written;
}
