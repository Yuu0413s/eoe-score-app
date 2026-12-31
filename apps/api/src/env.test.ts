import { expect, test } from "bun:test";
import { validateEnv } from "./env";

const env = {
  DATABASE_URL: "postgresql://localhost/test",
  BETTER_AUTH_SECRET: "secret",
  BETTER_AUTH_URL: "http://localhost:5173",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "client-secret",
};

test("すべてそろっていると、そのまま返す", () => {
  expect(validateEnv(env)).toEqual(env);
});

test("無いものや空文字のものがあると、その名前を挙げて例外を投げる", () => {
  expect(() =>
    validateEnv({ ...env, BETTER_AUTH_SECRET: undefined, GOOGLE_CLIENT_ID: "" }),
  ).toThrow("BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID");
});

test.each([
  ["psql のコマンドごと貼ったもの", "psql 'postgresql://owner:PASSWORD@example.com/db'"],
  ["パスワードの # を変換していないもの", "postgresql://owner:PASS#WORD@example.com/db"],
  ["パスワードの \\ を変換していないもの", "postgresql://owner:PASS\\WORD@example.com/db"],
  ["ホスト名に \\ が混ざったもの", "postgresql://owner:PASSWORD@exa\\mple.com/db"],
  ["別の種類の URL", "https://owner:PASSWORD@example.com/db"],
])("DATABASE_URL の形式が誤っていると、値を含まない例外を投げる: %s", (_, databaseUrl) => {
  let message = "";
  try {
    validateEnv({ ...env, DATABASE_URL: databaseUrl });
  } catch (error) {
    message = String(error);
  }

  expect(message).toContain("DATABASE_URL の形式が正しくありません");
  expect(message).not.toContain("PASS");
});
