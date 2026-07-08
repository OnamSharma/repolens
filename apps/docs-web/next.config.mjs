import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Consume the workspace TS packages (built to dist ESM) directly.
  transpilePackages: [
    "@repolens/search",
    "@repolens/embeddings",
    "@repolens/shared",
    "@repolens/llm",
    "@repolens/mermaid",
  ],
  // Pin the tracing root to this monorepo (multiple lockfiles exist on disk).
  outputFileTracingRoot: resolve(here, "../.."),
};

export default nextConfig;
