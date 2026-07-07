import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/extension.ts"],
  // VS Code loads a CommonJS entry point; bundle the ESM workspace packages in.
  format: ["cjs"],
  platform: "node",
  target: "node18",
  bundle: true,
  clean: true,
  sourcemap: true,
  // `vscode` is provided by the host; `typescript` is required at runtime.
  external: ["vscode", "typescript"],
  // Bundle the workspace packages and their small pure-JS deps so the extension
  // is self-contained (only `vscode` and `typescript` resolved at runtime).
  noExternal: [/^@repolens\//, "zod", "ignore"],
});
