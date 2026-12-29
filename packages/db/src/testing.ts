import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./client";
import * as schema from "./schema";

const migrationsFolder = join(import.meta.dir, "../drizzle");

// 本番と同じマイグレーションを当てる。schema.ts から直接表を作ると、
// マイグレーションの作り忘れにテストで気づけない
export async function createTestDb(): Promise<Db> {
  const db = drizzle({ client: new PGlite(), schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder });
  return db;
}
