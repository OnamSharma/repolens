import type { FileAnalyzer, FileContribution } from "@repolens/core";
import type { ApiEndpoint, FileNode, HttpMethod } from "@repolens/shared";
import { findingId } from "../util.js";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD", "ALL"] as const;

// app.get("/x", …) / router.post(`/y`, …) / fastify.get('/z', …)
const EXPRESS_RE =
  /\b(?:app|router|fastify|server|api)\.(get|post|put|patch|delete|options|head|all)\s*\(\s*["'`]([^"'`]+)["'`]/gi;

// Next.js app-router handlers: `export function GET() {}` / `export const POST = …`
const NEXT_HANDLER_RE =
  /export\s+(?:async\s+)?(?:function\s+|const\s+)(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g;

// FastAPI: `@app.get("/x")` / `@router.post("/y")`
const FASTAPI_RE =
  /@\w+\.(get|post|put|patch|delete|options|head)\s*\(\s*["']([^"']+)["']/gi;
// Flask: `@app.route("/x", methods=["POST"])`
const FLASK_RE =
  /@\w+\.route\s*\(\s*["']([^"']+)["'](?:[^)]*methods\s*=\s*\[([^\]]*)\])?/gi;

/** Convert a FastAPI/Flask `{id}` path param to the normalized `:id` form. */
function normalizePythonPath(path: string): string {
  return path.replace(/\{([^}:]+)(?::[^}]+)?\}/g, ":$1");
}

// Go routers: `r.GET("/x", …)` (gin/chi/gorilla) and `app.Get("/x")` (Fiber).
const GO_ROUTE_RE =
  /\.\s*(Get|Post|Put|Patch|Delete|Head|Options|GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*\(\s*"([^"]+)"/g;

function endpoint(
  style: ApiEndpoint["style"],
  method: HttpMethod,
  path: string,
  file: string,
): ApiEndpoint {
  return {
    id: findingId(["api", style, method, path, file]),
    style,
    method,
    path,
    params: pathParams(path),
    description: undefined,
  };
}

/** Extract `:param` / `*` path parameters into ApiParam descriptors. */
function pathParams(path: string): ApiEndpoint["params"] {
  const params: ApiEndpoint["params"] = [];
  for (const m of path.matchAll(/:([A-Za-z0-9_]+)/g)) {
    if (m[1]) params.push({ name: m[1], in: "path", required: true });
  }
  return params;
}

/** `app/api/users/[id]/route.ts` → `/api/users/:id`. */
function nextAppRoutePath(filePath: string): string | undefined {
  const marker = filePath.match(/(?:^|\/)(?:src\/)?app\/(.*)\/route\.[cm]?[jt]sx?$/);
  if (!marker || marker[1] === undefined) return undefined;
  const segments = marker[1]
    .split("/")
    .filter((s) => s && !/^\(.*\)$/.test(s)) // drop route groups (group)
    .map((s) =>
      s
        .replace(/^\[\.\.\.(.+)\]$/, "*")
        .replace(/^\[(.+)\]$/, ":$1"),
    );
  return `/${segments.join("/")}`;
}

/** `pages/api/users/[id].ts` → `/api/users/:id`. */
function nextPagesApiPath(filePath: string): string | undefined {
  const marker = filePath.match(/(?:^|\/)(?:src\/)?pages\/(api\/.*)\.[cm]?[jt]sx?$/);
  if (!marker || marker[1] === undefined) return undefined;
  return `/${marker[1]
    .replace(/\/index$/, "")
    .split("/")
    .map((s) => s.replace(/^\[\.\.\.(.+)\]$/, "*").replace(/^\[(.+)\]$/, ":$1"))
    .join("/")}`;
}

/**
 * Detects HTTP API endpoints. Handles Express/Fastify method calls and Next.js
 * route files (both the app-router `route.ts` and legacy `pages/api`). Other
 * styles (tRPC/GraphQL/NestJS) arrive behind the same shape in later work.
 */
export const apiAnalyzer: FileAnalyzer = {
  id: "api",

  supports(file: FileNode): boolean {
    return file.role === "source";
  },

  analyzeFile({ file, content }): FileContribution {
    const apis: ApiEndpoint[] = [];

    // Go: gin / echo / chi / gorilla / Fiber router methods.
    if (file.language === "go") {
      GO_ROUTE_RE.lastIndex = 0;
      let gm: RegExpExecArray | null;
      while ((gm = GO_ROUTE_RE.exec(content)) !== null) {
        const method = (gm[1] ?? "get").toUpperCase() as HttpMethod;
        // Go routers use `:id` and `*wildcard` params already.
        apis.push(endpoint("rest", method, gm[2] ?? "/", file.path));
      }
      return { apis };
    }

    // Python: FastAPI / Flask decorators.
    if (file.language === "python") {
      FASTAPI_RE.lastIndex = 0;
      let fm: RegExpExecArray | null;
      while ((fm = FASTAPI_RE.exec(content)) !== null) {
        const method = (fm[1] ?? "get").toUpperCase() as HttpMethod;
        apis.push(endpoint("fastapi", method, normalizePythonPath(fm[2] ?? "/"), file.path));
      }
      FLASK_RE.lastIndex = 0;
      let km: RegExpExecArray | null;
      while ((km = FLASK_RE.exec(content)) !== null) {
        const path = normalizePythonPath(km[1] ?? "/");
        const methods = km[2]
          ? km[2].split(",").map((m) => m.replace(/["'\s]/g, "").toUpperCase())
          : ["GET"];
        for (const m of methods) {
          const method = (HTTP_METHODS as readonly string[]).includes(m) ? (m as HttpMethod) : "GET";
          apis.push(endpoint("rest", method, path, file.path));
        }
      }
      return { apis };
    }

    // Next.js app-router route file.
    const appPath = nextAppRoutePath(file.path);
    if (appPath) {
      NEXT_HANDLER_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = NEXT_HANDLER_RE.exec(content)) !== null) {
        apis.push(endpoint("rest", m[1] as HttpMethod, appPath, file.path));
      }
    }

    // Next.js legacy pages/api file — single handler, method unknown.
    const pagesPath = nextPagesApiPath(file.path);
    if (pagesPath) {
      apis.push(endpoint("rest", "ALL", pagesPath, file.path));
    }

    // Express / Fastify style route registrations.
    EXPRESS_RE.lastIndex = 0;
    let em: RegExpExecArray | null;
    while ((em = EXPRESS_RE.exec(content)) !== null) {
      const method = (em[1] ?? "get").toUpperCase();
      const path = em[2] ?? "/";
      const normalizedMethod = (HTTP_METHODS as readonly string[]).includes(method)
        ? (method as HttpMethod)
        : "GET";
      apis.push(endpoint("express", normalizedMethod, path, file.path));
    }

    return { apis };
  },
};
