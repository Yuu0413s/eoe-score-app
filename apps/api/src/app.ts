import type { Db } from "@eoe-score/db";
import { users } from "@eoe-score/db/schema";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { Auth } from "./auth";
import type { Env } from "./env";
import { toLoggableError } from "./loggable-error";

type Services = { db: Db; auth: Auth };

type CurrentUser = {
  id: string;
  participantCode: string;
  role: (typeof users.$inferSelect)["role"];
  hasConsented: boolean;
};

type AppEnv = { Bindings: Env; Variables: Services & { currentUser: CurrentUser } };

// apps/web/src/api/me.ts に同じ形を書き写している。片方だけ変えても型チェックでは見つからない
type MeResponse = Omit<CurrentUser, "id">;

type ErrorResponse = { code: string; message: string };

const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  // 応答が途中で保存されると、ログアウトしたあとや別の人に、前の人の情報が返るおそれがある
  c.header("cache-control", "no-store");
  const { headers, response: session } = await c.var.auth.api.getSession({
    headers: c.req.raw.headers,
    returnHeaders: true,
  });
  // getSession は DB の期限を延ばすだけなので、延ばした Cookie はここでブラウザに渡す
  for (const cookie of headers.getSetCookie()) {
    c.header("set-cookie", cookie, { append: true });
  }
  if (!session) {
    return c.json<ErrorResponse>({ code: "UNAUTHORIZED", message: "ログインが必要です" }, 401);
  }

  const { id, participantCode, role, consentedAt } = session.user;
  // DB では NOT NULL だが、better-auth の型では null もありうる（auth.ts の required: false のため）
  if (!participantCode || !role) {
    throw new Error("users の参加者IDか役割が読み取れません");
  }
  c.set("currentUser", { id, participantCode, role, hasConsented: Boolean(consentedAt) });
  await next();
});

function toMeResponse({ participantCode, role, hasConsented }: CurrentUser): MeResponse {
  return { participantCode, role, hasConsented };
}

export function createApp(createServices: (env: Env) => Services) {
  // Web と同じドメインで /api/* だけをこの Worker に振り分けるので、ルートは /api から始める
  const app = new Hono<AppEnv>().basePath("/api");

  app.notFound((c) =>
    c.json<ErrorResponse>({ code: "NOT_FOUND", message: "見つかりませんでした" }, 404),
  );
  app.onError((error, c) => {
    // csrf() は、断るときに 403 の例外を投げる
    if (error instanceof HTTPException && error.status === 403) {
      return c.json<ErrorResponse>(
        { code: "FORBIDDEN", message: "この操作は許可されていません" },
        403,
      );
    }
    console.error(toLoggableError(error));
    // Google から戻る URL はブラウザが直接開くので、JSON を返すとそのまま画面に出る
    if (c.req.path.startsWith("/api/auth/callback/")) {
      return c.redirect("/?error=internal_server_error");
    }
    return c.json<ErrorResponse>(
      { code: "INTERNAL_SERVER_ERROR", message: "サーバーでエラーが起きました" },
      500,
    );
  });

  app.get("/health", (c) => c.json({ status: "ok" }));

  // /health は DB や環境変数がなくても答えられるように、これより前に置く
  app.use(async (c, next) => {
    const { db, auth } = createServices(c.env);
    c.set("db", db);
    c.set("auth", auth);
    await next();
  });

  app.on(["GET", "POST"], "/auth/*", (c) => c.var.auth.handler(c.req.raw));

  // Cookie は同じドメインの別のサイトからのリクエストにも付くので、書き込みは送信元を確かめる。
  // /auth/* は better-auth が自分で確かめるので、これより前に置く。
  // csrf() は JSON のリクエストを確かめない（ブラウザが送る前に止める前提）。CORS を許可するときは、ここも見直す
  app.use(csrf());

  app.get("/me", requireUser, (c) => c.json(toMeResponse(c.var.currentUser)));

  app.post("/consent", requireUser, async (c) => {
    const { currentUser, db } = c.var;
    await db
      .update(users)
      .set({ consentedAt: sql`now()`, updatedAt: sql`now()` })
      .where(and(eq(users.id, currentUser.id), isNull(users.consentedAt)));
    return c.json(toMeResponse({ ...currentUser, hasConsented: true }));
  });

  return app;
}
