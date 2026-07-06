import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: false,
  clean: true,
  sourcemap: false,
  target: "node20",
  // Make the output directly executable via the bin shebang.
  banner: { js: "#!/usr/bin/env node" },
});
