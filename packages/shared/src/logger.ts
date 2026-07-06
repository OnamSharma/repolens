/**
 * Minimal, dependency-free structured logger. The CLI renders these with
 * chalk/ora; the API forwards them as JSON. Keeping it tiny avoids pulling a
 * logging framework into every package.
 */
export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

export interface LogRecord {
  level: Exclude<LogLevel, "silent">;
  msg: string;
  time: string;
  scope?: string;
  data?: Record<string, unknown>;
}

export type LogSink = (record: LogRecord) => void;

export interface Logger {
  debug(msg: string, data?: Record<string, unknown>): void;
  info(msg: string, data?: Record<string, unknown>): void;
  warn(msg: string, data?: Record<string, unknown>): void;
  error(msg: string, data?: Record<string, unknown>): void;
  child(scope: string): Logger;
}

export interface LoggerOptions {
  level?: LogLevel;
  scope?: string;
  sink?: LogSink;
}

const defaultSink: LogSink = (r) => {
  const prefix = r.scope ? `[${r.scope}] ` : "";
  const line = `${prefix}${r.msg}`;
  if (r.level === "error") console.error(line);
  else if (r.level === "warn") console.warn(line);
  else console.log(line);
};

/** Create a logger. Sinks let the CLI/API swap in chalk/ora or JSON output. */
export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? "info";
  const sink = options.sink ?? defaultSink;
  const threshold = LEVEL_WEIGHT[level];

  const emit = (
    lvl: Exclude<LogLevel, "silent">,
    msg: string,
    data?: Record<string, unknown>,
  ): void => {
    if (LEVEL_WEIGHT[lvl] < threshold) return;
    sink({ level: lvl, msg, time: new Date().toISOString(), scope: options.scope, data });
  };

  return {
    debug: (m, d) => emit("debug", m, d),
    info: (m, d) => emit("info", m, d),
    warn: (m, d) => emit("warn", m, d),
    error: (m, d) => emit("error", m, d),
    child: (scope) =>
      createLogger({
        level,
        sink,
        scope: options.scope ? `${options.scope}:${scope}` : scope,
      }),
  };
}
