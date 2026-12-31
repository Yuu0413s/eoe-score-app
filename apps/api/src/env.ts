import { isPostgresUrl } from "@eoe-score/db";

const envNames = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
] as const;

export type Env = Record<(typeof envNames)[number], string>;

// ユーザー名やパスワードを含む URL も断る。better-auth が Google からの戻り先の URL に
// そのまま使い、ログイン前のブラウザに返してしまう
function isHttpUrlWithoutCredentials(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { protocol, username, password } = new URL(url);
  return ["http:", "https:"].includes(protocol) && !username && !password;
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
  // better-auth は読めない URL を、そのまま例外のメッセージに入れる。接続文字列を貼り間違えると、
  // パスワードがログに残るので、渡す前に確かめる
  if (!isHttpUrlWithoutCredentials(validEnv.BETTER_AUTH_URL)) {
    throw new Error("BETTER_AUTH_URL の形式が正しくありません");
  }
  return validEnv;
}
