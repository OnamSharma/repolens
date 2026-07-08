import type { ProjectAnalysisInput, ProjectAnalyzer, ProjectContribution } from "@repolens/core";
import type { DetectedTech, PackageManager, StackFacts } from "@repolens/shared";

/** npm dependency → detected technology (name + category). */
const DEP_MAP: Record<string, { name: string; category: keyof StackFacts | "framework" }> = {
  next: { name: "Next.js", category: "frameworks" },
  react: { name: "React", category: "frameworks" },
  vue: { name: "Vue", category: "frameworks" },
  svelte: { name: "Svelte", category: "frameworks" },
  "@sveltejs/kit": { name: "SvelteKit", category: "frameworks" },
  nuxt: { name: "Nuxt", category: "frameworks" },
  astro: { name: "Astro", category: "frameworks" },
  "@angular/core": { name: "Angular", category: "frameworks" },
  express: { name: "Express", category: "frameworks" },
  fastify: { name: "Fastify", category: "frameworks" },
  koa: { name: "Koa", category: "frameworks" },
  "@nestjs/core": { name: "NestJS", category: "frameworks" },
  "@remix-run/react": { name: "Remix", category: "frameworks" },
  gatsby: { name: "Gatsby", category: "frameworks" },

  prisma: { name: "Prisma", category: "orms" },
  "@prisma/client": { name: "Prisma", category: "orms" },
  "drizzle-orm": { name: "Drizzle", category: "orms" },
  typeorm: { name: "TypeORM", category: "orms" },
  mongoose: { name: "Mongoose", category: "orms" },
  sequelize: { name: "Sequelize", category: "orms" },

  pg: { name: "PostgreSQL", category: "databases" },
  postgres: { name: "PostgreSQL", category: "databases" },
  mysql: { name: "MySQL", category: "databases" },
  mysql2: { name: "MySQL", category: "databases" },
  sqlite3: { name: "SQLite", category: "databases" },
  "better-sqlite3": { name: "SQLite", category: "databases" },
  mongodb: { name: "MongoDB", category: "databases" },
  redis: { name: "Redis", category: "databases" },
  ioredis: { name: "Redis", category: "databases" },

  stripe: { name: "Stripe", category: "cloud" },
  "aws-sdk": { name: "AWS", category: "cloud" },
  "@aws-sdk/client-s3": { name: "AWS", category: "cloud" },
  firebase: { name: "Firebase", category: "cloud" },
  "@supabase/supabase-js": { name: "Supabase", category: "cloud" },

  vite: { name: "Vite", category: "buildTools" },
  webpack: { name: "webpack", category: "buildTools" },
  esbuild: { name: "esbuild", category: "buildTools" },
  rollup: { name: "Rollup", category: "buildTools" },
  turbo: { name: "Turborepo", category: "buildTools" },
  tsup: { name: "tsup", category: "buildTools" },
  tailwindcss: { name: "TailwindCSS", category: "libraries" },
};

/** Python requirement/dependency → detected technology. */
const PY_MAP: Record<string, { name: string; category: keyof StackFacts }> = {
  django: { name: "Django", category: "frameworks" },
  flask: { name: "Flask", category: "frameworks" },
  fastapi: { name: "FastAPI", category: "frameworks" },
  sqlalchemy: { name: "SQLAlchemy", category: "orms" },
  psycopg2: { name: "PostgreSQL", category: "databases" },
  pymongo: { name: "MongoDB", category: "databases" },
  redis: { name: "Redis", category: "databases" },
};

function tech(name: string, category: string, evidence: string): DetectedTech {
  return { name, category, evidence: [evidence], confidence: 1 };
}

/** Detects the technology stack from manifests, lockfiles and scanned files. */
export const stackAnalyzer: ProjectAnalyzer = {
  id: "stack",

  async analyzeProject(input: ProjectAnalysisInput): Promise<ProjectContribution> {
    const stack: Partial<StackFacts> = {
      frameworks: [],
      databases: [],
      orms: [],
      ci: [],
      cloud: [],
      buildTools: [],
      libraries: [],
      workspaces: [],
    };
    const seen = new Set<string>();
    const add = (bucket: keyof StackFacts, t: DetectedTech): void => {
      const key = `${bucket}:${t.name}`;
      if (seen.has(key)) return;
      seen.add(key);
      (stack[bucket] as DetectedTech[]).push(t);
    };

    await detectFromPackageJson(input, stack, add);
    await detectFromPython(input, add);
    await detectFromGo(input, stack, add);
    detectPackageManager(input, stack);
    detectFromFiles(input, stack, add);

    return { stack };
  },
};

/** Go modules: detect frameworks/db/orm from go.mod require directives. */
const GO_MAP: Record<string, { name: string; category: keyof StackFacts }> = {
  "github.com/gin-gonic/gin": { name: "Gin", category: "frameworks" },
  "github.com/labstack/echo": { name: "Echo", category: "frameworks" },
  "github.com/gofiber/fiber": { name: "Fiber", category: "frameworks" },
  "github.com/go-chi/chi": { name: "chi", category: "frameworks" },
  "github.com/gorilla/mux": { name: "Gorilla Mux", category: "frameworks" },
  "gorm.io/gorm": { name: "GORM", category: "orms" },
  "github.com/lib/pq": { name: "PostgreSQL", category: "databases" },
  "github.com/go-sql-driver/mysql": { name: "MySQL", category: "databases" },
  "go.mongodb.org/mongo-driver": { name: "MongoDB", category: "databases" },
  "github.com/redis/go-redis": { name: "Redis", category: "databases" },
};

async function detectFromGo(
  input: ProjectAnalysisInput,
  stack: Partial<StackFacts>,
  add: (bucket: keyof StackFacts, t: DetectedTech) => void,
): Promise<void> {
  const raw = await input.readFile("go.mod");
  if (!raw) return;
  stack.packageManager = "go";
  for (const [mod, hit] of Object.entries(GO_MAP)) {
    if (raw.includes(mod)) {
      add(hit.category, tech(hit.name, hit.category, `"${mod}" in go.mod`));
    }
  }
}

async function detectFromPackageJson(
  input: ProjectAnalysisInput,
  stack: Partial<StackFacts>,
  add: (bucket: keyof StackFacts, t: DetectedTech) => void,
): Promise<void> {
  const raw = await input.readFile("package.json");
  if (!raw) return;
  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    workspaces?: string[] | { packages?: string[] };
  };
  try {
    pkg = JSON.parse(raw);
  } catch {
    return;
  }

  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [dep, version] of Object.entries(deps)) {
    const hit = DEP_MAP[dep];
    if (!hit) continue;
    const bucket = (hit.category === "framework" ? "frameworks" : hit.category) as keyof StackFacts;
    add(bucket, {
      name: hit.name,
      category: bucket,
      version: version.replace(/^[\^~]/, ""),
      evidence: [`dependency "${dep}" in package.json`],
      confidence: 1,
    });
  }

  const ws = Array.isArray(pkg.workspaces) ? pkg.workspaces : pkg.workspaces?.packages;
  if (ws && ws.length > 0) {
    stack.isMonorepo = true;
    stack.workspaces = ws;
  }
}

async function detectFromPython(
  input: ProjectAnalysisInput,
  add: (bucket: keyof StackFacts, t: DetectedTech) => void,
): Promise<void> {
  const sources = [
    await input.readFile("requirements.txt"),
    await input.readFile("pyproject.toml"),
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
  if (!sources) return;
  for (const [dep, hit] of Object.entries(PY_MAP)) {
    if (new RegExp(`(^|[^a-z0-9_])${dep}([^a-z0-9_]|$)`).test(sources)) {
      add(hit.category, tech(hit.name, hit.category, `"${dep}" in Python requirements`));
    }
  }
}

function detectPackageManager(input: ProjectAnalysisInput, stack: Partial<StackFacts>): void {
  const paths = new Set(input.graph.files.map((f) => f.path));
  const lock: Array<[string, PackageManager]> = [
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
    ["bun.lockb", "bun"],
    ["package-lock.json", "npm"],
    ["poetry.lock", "poetry"],
    ["uv.lock", "uv"],
    ["requirements.txt", "pip"],
  ];
  for (const [file, mgr] of lock) {
    if (paths.has(file)) {
      stack.packageManager = mgr;
      break;
    }
  }
}

function detectFromFiles(
  input: ProjectAnalysisInput,
  stack: Partial<StackFacts>,
  add: (bucket: keyof StackFacts, t: DetectedTech) => void,
): void {
  const paths = input.graph.files.map((f) => f.path);
  const has = (re: RegExp): boolean => paths.some((p) => re.test(p));

  if (has(/(?:^|\/)Dockerfile$/) || has(/docker-compose\.ya?ml$/)) {
    stack.hasDocker = true;
  }
  if (has(/(?:^|\/)\.github\/workflows\/.+\.ya?ml$/)) {
    add("ci", tech("GitHub Actions", "ci", ".github/workflows/*"));
  }
  if (has(/(?:^|\/)\.gitlab-ci\.yml$/)) add("ci", tech("GitLab CI", "ci", ".gitlab-ci.yml"));
  if (has(/(?:^|\/)\.circleci\/config\.yml$/)) add("ci", tech("CircleCI", "ci", ".circleci/config.yml"));
  if (has(/(?:^|\/)vercel\.json$/)) add("cloud", tech("Vercel", "cloud", "vercel.json"));
  if (has(/(?:^|\/)(?:pnpm-workspace\.yaml|turbo\.json)$/)) stack.isMonorepo = true;
  if (has(/(?:^|\/)prisma\/schema\.prisma$/)) add("orms", tech("Prisma", "orms", "prisma/schema.prisma"));
}
