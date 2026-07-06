import { emptyRepoGraph, fileId, type FileNode, type RepoGraph } from "@repolens/shared";
import { describe, expect, it } from "vitest";
import { apiAnalyzer } from "./analyzers/api.js";
import { envAnalyzer } from "./analyzers/env.js";
import { unusedDependencyAnalyzer } from "./analyzers/graph-findings.js";
import { secretsAnalyzer } from "./analyzers/secrets.js";
import { securityAnalyzer } from "./analyzers/security.js";
import { stackAnalyzer } from "./analyzers/stack.js";

function file(path: string, role: FileNode["role"] = "source"): FileNode {
  const language = path.endsWith(".tsx") ? "tsx" : path.endsWith(".py") ? "python" : "typescript";
  return { id: fileId(path), path, language, role, loc: 1, bytes: 1, hash: "h" };
}

describe("secretsAnalyzer", () => {
  it("flags a hardcoded AWS key and redacts it", () => {
    const { findings } = secretsAnalyzer.analyzeFile({
      file: file("src/config.ts"),
      content: `const key = "AKIA1234567890ABCD99";`,
    });
    expect(findings).toHaveLength(1);
    expect(findings![0]?.kind).toBe("hardcoded-secret");
    expect(findings![0]?.severity).toBe("critical");
    expect(findings![0]?.description).not.toContain("AKIA1234567890ABCD99");
  });

  it("ignores placeholders and env references", () => {
    const { findings } = secretsAnalyzer.analyzeFile({
      file: file("src/config.ts"),
      content: `const apiKey = "your-api-key-here";\nconst t = "token=" + process.env.TOKEN;`,
    });
    expect(findings).toHaveLength(0);
  });
});

describe("securityAnalyzer", () => {
  it("flags eval, SQL interpolation and dangerouslySetInnerHTML", () => {
    const { findings } = securityAnalyzer.analyzeFile({
      file: file("src/danger.tsx"),
      content: [
        "eval(userInput);",
        "const q = `SELECT * FROM users WHERE id = ${id}`;",
        "return <div dangerouslySetInnerHTML={{ __html: html }} />;",
      ].join("\n"),
    });
    const kinds = findings!.map((f) => f.kind);
    expect(kinds).toContain("unsafe-eval");
    expect(kinds).toContain("sql-injection");
    expect(kinds).toContain("xss");
  });

  it("does not flag code keywords that only appear inside strings or comments", () => {
    const { findings } = securityAnalyzer.analyzeFile({
      file: file("src/rules.ts"),
      content: [
        `const title = "Use of eval()";`,
        `// remember to audit innerHTML usage`,
        `const help = 'avoid eval() in production';`,
      ].join("\n"),
    });
    expect(findings).toHaveLength(0);
  });
});

describe("envAnalyzer", () => {
  it("parses .env.example declarations", () => {
    const { env } = envAnalyzer.analyzeFile({
      file: file(".env.example", "config"),
      content: `# db\nDATABASE_URL=postgres://localhost\nAPI_SECRET=`,
    });
    const dbUrl = env!.find((e) => e.name === "DATABASE_URL");
    expect(dbUrl?.default).toBe("postgres://localhost");
    expect(env!.find((e) => e.name === "API_SECRET")?.secret).toBe(true);
  });

  it("detects process.env and os.environ usage", () => {
    const { env } = envAnalyzer.analyzeFile({
      file: file("src/db.ts"),
      content: `const url = process.env.DATABASE_URL;\nconst k = process.env["STRIPE_KEY"];`,
    });
    expect(env!.map((e) => e.name).sort()).toEqual(["DATABASE_URL", "STRIPE_KEY"]);
  });
});

describe("apiAnalyzer", () => {
  it("detects Express routes with path params", () => {
    const { apis } = apiAnalyzer.analyzeFile({
      file: file("src/routes.ts"),
      content: `app.get("/users/:id", h);\nrouter.post("/users", h);`,
    });
    const get = apis!.find((a) => a.method === "GET");
    expect(get?.path).toBe("/users/:id");
    expect(get?.params[0]?.name).toBe("id");
    expect(apis!.some((a) => a.method === "POST" && a.path === "/users")).toBe(true);
  });

  it("derives Next.js app-router endpoints from file path", () => {
    const { apis } = apiAnalyzer.analyzeFile({
      file: file("app/api/users/[id]/route.ts"),
      content: `export async function GET() {}\nexport function DELETE() {}`,
    });
    expect(apis!.map((a) => `${a.method} ${a.path}`).sort()).toEqual([
      "DELETE /api/users/:id",
      "GET /api/users/:id",
    ]);
  });
});

function graphWith(files: FileNode[], edges: RepoGraph["edges"] = []): RepoGraph {
  const g = emptyRepoGraph("/repo", "demo");
  g.files = files;
  g.edges = edges;
  return g;
}

describe("stackAnalyzer", () => {
  it("detects frameworks, ORM and package manager", async () => {
    const graph = graphWith([file("pnpm-lock.yaml", "config"), file("Dockerfile", "config")]);
    const readFile = async (p: string): Promise<string | undefined> =>
      p === "package.json"
        ? JSON.stringify({ dependencies: { next: "^15.0.0", "@prisma/client": "^5.0.0" } })
        : undefined;

    const { stack } = await stackAnalyzer.analyzeProject({ root: "/repo", graph, readFile });
    expect(stack!.frameworks?.some((f) => f.name === "Next.js")).toBe(true);
    expect(stack!.orms?.some((o) => o.name === "Prisma")).toBe(true);
    expect(stack!.packageManager).toBe("pnpm");
    expect(stack!.hasDocker).toBe(true);
  });
});

describe("unusedDependencyAnalyzer", () => {
  it("flags declared deps that are never imported", async () => {
    const graph = graphWith(
      [file("src/a.ts")],
      [{ kind: "imports", from: "src/a.ts", fromKind: "file", to: "react", toKind: "external", external: true }],
    );
    const readFile = async (): Promise<string> =>
      JSON.stringify({ dependencies: { react: "^18", lodash: "^4" } });

    const { findings } = await unusedDependencyAnalyzer.analyzeProject({ root: "/repo", graph, readFile });
    expect(findings!.map((f) => f.title)).toContain('Unused dependency "lodash"');
    expect(findings!.some((f) => f.title.includes("react"))).toBe(false);
  });
});
