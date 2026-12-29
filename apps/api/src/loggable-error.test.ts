import { expect, test } from "bun:test";
import { DrizzleQueryError } from "drizzle-orm";
import { toLoggableError } from "./loggable-error";

test("別の例外に包まれた DB のエラーでも、SQL に渡した値を含めず、SQL と原因は残す", () => {
  const databaseError = Object.assign(new Error("duplicate key value"), {
    code: "23505",
    detail: "Key (email)=(secret@example.com) already exists.",
  });
  const queryError = new DrizzleQueryError(
    "insert into users values ($1)",
    ["secret@example.com"],
    databaseError,
  );

  const loggedText = Bun.inspect(
    toLoggableError(new Error("Failed to get session", { cause: queryError })),
    { depth: 10 },
  );

  expect(loggedText).not.toContain("secret@example.com");
  expect(loggedText).toContain("insert into users values ($1)");
  expect(loggedText).toContain("duplicate key value");
  expect(loggedText).toContain("23505");
});

test("例外でない値は、文字ならそのまま、オブジェクトなら中身を省いて返す", () => {
  expect(toLoggableError("Failed to query")).toBe("Failed to query");
  expect(toLoggableError({ where: [{ value: "secret@example.com" }] })).toBe("[省略]");
});
