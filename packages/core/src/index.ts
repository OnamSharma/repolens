export * from "./config.js";
export * from "./scanner.js";
export * from "./pool.js";
export * from "./analyzer-types.js";
export * from "./contributions.js";
export * from "./cache.js";
export * from "./engine.js";
export * from "./summary.js";

// Re-export graph queries so consumers get one entry point for analysis.
export {
  buildGraph,
  dependencyStats,
  findCircularDependencies,
  findUnusedFiles,
} from "@repolens/graph";
