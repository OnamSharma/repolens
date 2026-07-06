import { z } from "zod";

export const OrmSchema = z.enum([
  "prisma",
  "drizzle",
  "typeorm",
  "mongoose",
  "sequelize",
  "sqlalchemy",
  "django",
  "unknown",
]);
export type Orm = z.infer<typeof OrmSchema>;

export const FieldSchema = z.object({
  name: z.string(),
  type: z.string(),
  nullable: z.boolean().default(false),
  isPrimaryKey: z.boolean().default(false),
  isUnique: z.boolean().default(false),
  default: z.string().optional(),
});
export type Field = z.infer<typeof FieldSchema>;

export const RelationSchema = z.object({
  /** Related model/table name. */
  target: z.string(),
  kind: z.enum(["one-to-one", "one-to-many", "many-to-one", "many-to-many"]),
  field: z.string().optional(),
});
export type Relation = z.infer<typeof RelationSchema>;

/**
 * A normalized ORM entity (Prisma / Drizzle / TypeORM / Mongoose / SQLAlchemy /
 * Django all map here) — feeds the Database Analyzer and its ER diagram.
 */
export const DataModelSchema = z.object({
  id: z.string(),
  name: z.string(),
  orm: OrmSchema,
  tableName: z.string().optional(),
  fields: z.array(FieldSchema).default([]),
  relations: z.array(RelationSchema).default([]),
  indexes: z.array(z.string()).default([]),
  /** Defining file, repo-root-relative POSIX path. */
  path: z.string().optional(),
});
export type DataModel = z.infer<typeof DataModelSchema>;
