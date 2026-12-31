import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./client";
import * as schema from "./schema";

type TestDb = { db: Db; close: () => Promise<void> };

const migrationsFolder = join(import.meta.dir, "../drizzle");

let migratedDataDir: ReturnType<typeof dumpMigratedDataDir> | undefined;

// 本番と同じマイグレーションを当てる。schema.ts から直接表を作ると、
// マイグレーションの作り忘れにテストで気づけない
async function dumpMigratedDataDir() {
  const client = new PGlite();
  await migrate(drizzle({ client }), { migrationsFolder });
  const dataDir = await client.dumpDataDir("none");
  await client.close();
  return dataDir;
}

// マイグレーションを毎回当てると1件に0.5秒ほどかかるので、最初の1回の写しから作る。
// 閉じないとメモリが残りつづけるので、テストが終わるたびに close を呼ぶ
export async function createTestDb(): Promise<TestDb> {
  migratedDataDir ??= dumpMigratedDataDir();
  const client = new PGlite({ loadDataDir: await migratedDataDir });
  return {
    db: drizzle({ client, schema, casing: "snake_case" }),
    close: () => client.close(),
  };
}
