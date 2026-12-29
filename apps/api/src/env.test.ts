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
