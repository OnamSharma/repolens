/**
 * Base error for all RepoLens failures. Carries a machine-readable `code` so
 * the CLI and API can present actionable messages instead of raw stack traces.
 */
export class RepoLensError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.name = "RepoLensError";
    this.code = code;
    this.details = details;
  }
}

/** A file/entry could not be parsed. Non-fatal: the run continues without it. */
export class ParseError extends RepoLensError {
  readonly path: string;
  constructor(path: string, message: string, details?: unknown) {
    super("PARSE_ERROR", message, details);
    this.name = "ParseError";
    this.path = path;
  }
}

/** Configuration is invalid or missing. Fatal. */
export class ConfigError extends RepoLensError {
  constructor(message: string, details?: unknown) {
    super("CONFIG_ERROR", message, details);
    this.name = "ConfigError";
  }
}

/** A requested capability is not available (e.g. no parser for a language). */
export class UnsupportedError extends RepoLensError {
  constructor(message: string, details?: unknown) {
    super("UNSUPPORTED", message, details);
    this.name = "UnsupportedError";
  }
}
