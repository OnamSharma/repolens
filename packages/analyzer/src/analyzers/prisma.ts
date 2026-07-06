import type { ProjectAnalysisInput, ProjectAnalyzer, ProjectContribution } from "@repolens/core";
import type { DataModel, Field, Relation } from "@repolens/shared";
import { findingId } from "../util.js";

const SCALARS = new Set([
  "String",
  "Boolean",
  "Int",
  "BigInt",
  "Float",
  "Decimal",
  "DateTime",
  "Json",
  "Bytes",
]);

/** Parse `model Name { … }` blocks from a Prisma schema into DataModels. */
function parseSchema(content: string, path: string): DataModel[] {
  const models: DataModel[] = [];
  const modelRe = /model\s+([A-Za-z0-9_]+)\s*\{([^}]*)\}/g;
  let m: RegExpExecArray | null;

  while ((m = modelRe.exec(content)) !== null) {
    const name = m[1]!;
    const body = m[2]!;
    const fields: Field[] = [];
    const relations: Relation[] = [];
    let tableName: string | undefined;
    const indexes: string[] = [];

    for (const rawLine of body.split("\n")) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//")) continue;
      if (line.startsWith("@@")) {
        const map = line.match(/@@map\("([^"]+)"\)/);
        if (map) tableName = map[1];
        const idx = line.match(/@@(?:index|unique)\(\[([^\]]+)\]/);
        if (idx?.[1]) indexes.push(idx[1].replace(/\s/g, ""));
        continue;
      }
      const parts = line.split(/\s+/);
      if (parts.length < 2) continue;
      const fieldName = parts[0]!;
      const rawType = parts[1]!;
      const isList = rawType.endsWith("[]");
      const nullable = rawType.endsWith("?");
      const baseType = rawType.replace(/[?[\]]/g, "");

      if (SCALARS.has(baseType) || baseType === baseType.toLowerCase()) {
        fields.push({
          name: fieldName,
          type: baseType,
          nullable,
          isPrimaryKey: line.includes("@id"),
          isUnique: line.includes("@unique"),
          default: line.match(/@default\(([^)]*)\)/)?.[1],
        });
      } else {
        // A field whose type is another model = a relation.
        relations.push({
          target: baseType,
          kind: isList ? "one-to-many" : nullable ? "many-to-one" : "one-to-one",
          field: fieldName,
        });
      }
    }

    models.push({
      id: findingId(["model", path, name]),
      name,
      orm: "prisma",
      tableName,
      fields,
      relations,
      indexes,
      path,
    });
  }
  return models;
}

/**
 * Database analyzer for Prisma. Reads every `*.prisma` file in the repo and
 * normalizes its models into {@link DataModel}s, which drive DATABASE docs and
 * the ER diagram. Other ORMs plug in behind the same normalized shape.
 */
export const prismaAnalyzer: ProjectAnalyzer = {
  id: "prisma",

  async analyzeProject(input: ProjectAnalysisInput): Promise<ProjectContribution> {
    const schemaPaths = input.graph.files
      .filter((f) => f.path.endsWith(".prisma"))
      .map((f) => f.path);
    // Default location even if the scanner classified it oddly.
    if (!schemaPaths.includes("prisma/schema.prisma")) {
      schemaPaths.push("prisma/schema.prisma");
    }

    const data: DataModel[] = [];
    const seen = new Set<string>();
    for (const path of schemaPaths) {
      const content = await input.readFile(path);
      if (!content) continue;
      for (const model of parseSchema(content, path)) {
        if (seen.has(model.name)) continue;
        seen.add(model.name);
        data.push(model);
      }
    }
    return { data };
  },
};
