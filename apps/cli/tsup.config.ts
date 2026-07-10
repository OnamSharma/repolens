import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: false,
  clean: true,
  sourcemap: false,
  target: "node20",
  // Bundle the @repolens/* workspace packages into the CLI so the published
  // package is self-contained and `npx @onamsharma/repolens` resolves with no workspace.
  // Real npm deps (chalk, commander, ora, zod, ignore, typescript) stay
  // external and are installed from the published dependencies.
  noExternal: [/^@repolens\//],
  // Make the output directly executable via the bin shebang.
  banner: { js: "#!/usr/bin/env node" },
});
