import { DrizzleQueryError } from "drizzle-orm";

type LoggableError = {
  name: string;
  message: string;
  code?: unknown;
  stack?: string;
  cause?: unknown;
};

// 例外をそのまま出さず、出す項目を選んで組み立て直す。Drizzle の例外は、SQL に渡した値
// （メールアドレスやセッションのトークン）を message・stack・params に、DB の例外は detail に含む
export function toLoggableError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    // better-auth は検索条件（メールアドレスなど）をオブジェクトのままログに渡すことがある
    return typeof error === "object" && error !== null ? "[省略]" : error;
  }
  const loggableError: LoggableError = { name: error.name, message: error.message };
  if (error instanceof DrizzleQueryError) {
    loggableError.message = `Failed query: ${error.query}`;
  } else {
    loggableError.stack = error.stack;
  }
  if ("code" in error) {
    loggableError.code = error.code;
  }
  if (error.cause !== undefined) {
    loggableError.cause = toLoggableError(error.cause);
  }
  return loggableError;
}
