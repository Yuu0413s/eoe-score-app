import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// 本番の Neon とテストの PGlite の両方を受け取れるように、接続の方法に依存しない型にする
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

// neon() は読めない接続文字列を、パスワードごと例外のメッセージに入れるので、渡す前に確かめる。
// neon() は元の形と、http: に置き換えた形の両方で読む。片方だけの確認では、読めない値が通ってしまう
export function isPostgresUrl(databaseUrl: string): boolean {
  const scheme = /^postgres(ql)?:/;
  return (
    scheme.test(databaseUrl) &&
    URL.canParse(databaseUrl) &&
    URL.canParse(databaseUrl.replace(scheme, "http:"))
  );
}

// Workers では環境変数を process.env ではなく、リクエストごとの env から受け取る。
// そのため接続文字列を引数でもらい、呼び出す側で DB の接続を作る
export function createDb(databaseUrl: string): Db {
  return drizzle({
    client: neon(databaseUrl),
    schema,
    // drizzle.config.ts と同じ変換にそろえる（そろえないと、列名がずれる）
    casing: "snake_case",
  });
}
