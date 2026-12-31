const envNames = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
] as const;

export type Env = Record<(typeof envNames)[number], string>;

// neon() は読めない接続文字列を、パスワードごと例外のメッセージに入れるので、渡す前に確かめる。
// neon() は元の形と、http: に置き換えた形の両方で読む。片方だけの確認では、読めない値が通ってしまう
function isPostgresUrl(databaseUrl: string): boolean {
  const scheme = /^postgres(ql)?:/;
  return (
    scheme.test(databaseUrl) &&
    URL.canParse(databaseUrl) &&
    URL.canParse(databaseUrl.replace(scheme, "http:"))
  );
}

// better-auth は BETTER_AUTH_SECRET が無くても、公開されている既定の値で動いてしまうことがある
export function validateEnv(env: Partial<Env>): Env {
  const missingNames = envNames.filter((name) => !env[name]);
  if (missingNames.length > 0) {
    throw new Error(`環境変数が設定されていません: ${missingNames.join(", ")}`);
  }
  const validEnv = env as Env;
  if (!isPostgresUrl(validEnv.DATABASE_URL)) {
    throw new Error("DATABASE_URL の形式が正しくありません");
  }
  return validEnv;
}
