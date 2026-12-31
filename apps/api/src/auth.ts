import type { Db } from "@eoe-score/db";
import * as schema from "@eoe-score/db/schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Env } from "./env";
import { toLoggableError } from "./loggable-error";

type AuthEnv = Omit<Env, "DATABASE_URL">;

export function createAuth(db: Db, env: AuthEnv) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        // ID トークンは accounts に暗号化されずに残る。既定では、それを直接送るだけで本人としてログインできる
        disableIdTokenSignIn: true,
        // 既定では、Google のアカウントが1つだけのブラウザで、ログアウトしても別の人に替われない
        prompt: "select_account",
      },
    },
    user: {
      // input: false を外すと、本人が POST /api/auth/update-user で役割や参加者IDを書き換えられる
      additionalFields: {
        participantCode: { type: "string", required: false, input: false },
        role: { type: schema.userRole.enumValues, required: false, input: false },
        consentedAt: { type: "date", required: false, input: false },
      },
    },
    account: {
      encryptOAuthTokens: true,
      // 既定では、メールアドレスが同じなら別の Google アカウントでも、元の人の参加者IDと役割でログインできる
      accountLinking: { disableImplicitLinking: true },
    },
    advanced: {
      database: { generateId: "uuid" },
      ipAddress: { disableIpTracking: true },
    },
    // 既定では、better-auth の内部のルーターが例外を console.error に直接渡し、logger を通らない
    // errorURL が無いと、ログインの途中の記録が見つからないときに、better-auth の英語の画面が出る
    onAPIError: { throw: true, errorURL: "/" },
    logger: {
      log: (level, message, ...details) =>
        console[level](toLoggableError(message), ...details.map(toLoggableError)),
    },
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
