import type { DataModel } from "@repolens/shared";
import { safeId } from "./util.js";

const REL_SYMBOL: Record<string, string> = {
  "one-to-one": "||--||",
  "one-to-many": "||--o{",
  "many-to-one": "}o--||",
  "many-to-many": "}o--o{",
};

function erType(raw: string): string {
  // Mermaid ER types must be single tokens.
  return raw.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "unknown";
}

/**
 * Entity-relationship diagram from normalized ORM entities. Works for any ORM
 * (Prisma / Drizzle / TypeORM / Mongoose / SQLAlchemy / Django) because they
 * are all normalized to {@link DataModel} upstream.
 */
export function erDiagram(models: readonly DataModel[]): string {
  if (models.length === 0) return "erDiagram\n  %% No database models detected";

  const lines = ["erDiagram"];
  for (const model of models) {
    const entity = safeId(model.name);
    lines.push(`  ${entity} {`);
    for (const field of model.fields) {
      const flags = [field.isPrimaryKey ? "PK" : "", field.isUnique ? "UK" : ""]
        .filter(Boolean)
        .join(",");
      lines.push(`    ${erType(field.type)} ${safeId(field.name)}${flags ? ` "${flags}"` : ""}`);
    }
    lines.push("  }");
  }

  const seen = new Set<string>();
  for (const model of models) {
    for (const rel of model.relations) {
      const symbol = REL_SYMBOL[rel.kind] ?? "||--o{";
      const key = `${model.name}:${rel.target}:${rel.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(`  ${safeId(model.name)} ${symbol} ${safeId(rel.target)} : "${rel.field ?? "has"}"`);
    }
  }

  return lines.join("\n");
}
