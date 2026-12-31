import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { Db } from "@eoe-score/db";
import { accounts, sessions, users } from "@eoe-score/db/schema";
import { createTestDb } from "@eoe-score/db/testing";
import { eq, sql } from "drizzle-orm";
import { createApp } from "./app";
import { createAuth } from "./auth";

const origin = "http://localhost:5173";
const env = {
  BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
};

const encodeJson = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

function buildGoogleIdToken(name: string, googleAccountId: string): string {
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const payload = encodeJson({
    sub: googleAccountId,
    name,
    email: `${name}@example.com`,
    email_verified: true,
  });
  return `${header}.${payload}.signature`;
}

const toCookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

let db: Db;
let closeDb: () => Promise<void>;
let app: ReturnType<typeof createApp>;
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;

beforeEach(async () => {
  ({ db, close: closeDb } = await createTestDb());
  const auth = createAuth(db, env);
  app = createApp(() => ({ db, auth }));
  fetchSpy = spyOn(globalThis, "fetch");
});
afterEach(async () => {
  fetchSpy.mockRestore();
  await closeDb();
});

const post = (path: string, body: object, cookie = "") =>
  app.request(`${origin}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, cookie },
    body: JSON.stringify(body),
  });

// Google への通信だけを差し替え、state の照合や利用者の登録は本物の処理を通す
async function requestGoogleLogin(name: string, googleAccountId: string): Promise<Response> {
  const started = await post("/api/auth/sign-in/social", { provider: "google", callbackURL: "/" });
  const { url } = (await started.json()) as { url: string };
  const state = new URL(url).searchParams.get("state");
  fetchSpy.mockImplementation((async (input: RequestInfo | URL) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    if (requestUrl !== "https://oauth2.googleapis.com/token") {
      throw new Error(`想定外の通信: ${requestUrl}`);
    }
    return Response.json({
      access_token: "access-token",
      token_type: "Bearer",
      expires_in: 3600,
      id_token: buildGoogleIdToken(name, googleAccountId),
    });
  }) as unknown as typeof fetch);
  return app.request(`${origin}/api/auth/callback/google?code=code&state=${state}`, {
    headers: { cookie: toCookieHeader(started) },
  });
}

async function loginWithGoogle(name: string): Promise<string> {
  const callback = await requestGoogleLogin(name, `google-${name}`);
  expect(callback.status).toBe(302);
  expect(callback.headers.get("location")).toBe("/");
  return toCookieHeader(callback);
}

const requestMe = (cookie = "") => app.request(`${origin}/api/me`, { headers: { cookie } });

describe("Google ログイン", () => {
  test("初めてログインすると、登録順に参加者IDが付き、役割は participant になる", async () => {
    await loginWithGoogle("first");
    await loginWithGoogle("second");

    const registeredUsers = await db.select().from(users).orderBy(users.participantCode);
    expect(
      registeredUsers.map(({ name, participantCode, role }) => ({ name, participantCode, role })),
    ).toEqual([
      { name: "first", participantCode: "P001", role: "participant" },
      { name: "second", participantCode: "P002", role: "participant" },
    ]);
  });

  test("同じ Google アカウントでもう一度ログインしても、行も参加者IDも増えない", async () => {
    await loginWithGoogle("first");
    await loginWithGoogle("first");
    await loginWithGoogle("second");

    const registeredUsers = await db.select().from(users).orderBy(users.participantCode);
    expect(registeredUsers.map((user) => user.participantCode)).toEqual(["P001", "P002"]);
  });

  test("メールアドレスが同じでも、別の Google アカウントならログインできない", async () => {
    await loginWithGoogle("first");

    const response = await requestGoogleLogin("first", "google-other");

    expect(response.headers.get("location")).toContain("error=account_not_linked");
    expect((await requestMe(toCookieHeader(response))).status).toBe(401);
    expect(await db.select().from(accounts)).toHaveLength(1);
  });

  test.each([
    ["見つからない", "?code=code&state=unknown"],
    ["URL に無い", "?code=code"],
  ])(
    "ログインの途中の記録が%sまま Google から戻ると、エラーを付けて Web の / に戻す",
    async (_, query) => {
      const response = await app.request(`${origin}/api/auth/callback/google${query}`);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toStartWith("/?error=");
    },
  );

  test("ログインを始めると、Google のアカウントを選ぶ画面を出す指定が付く", async () => {
    const response = await post("/api/auth/sign-in/social", { provider: "google" });

    const { url } = (await response.json()) as { url: string };
    expect(new URL(url).searchParams.get("prompt")).toBe("select_account");
  });

  test("Google から戻る途中で DB のエラーが起きると、ログに残し、エラーを付けて Web の / に戻す", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    await db.execute(sql`alter table sessions rename to renamed_sessions`);

    const response = await requestGoogleLogin("first", "google-first");
    const loggedCount = errorSpy.mock.calls.length;
    errorSpy.mockRestore();

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/?error=internal_server_error");
    expect(loggedCount).toBeGreaterThan(0);
  });

  test("DB に残っている ID トークンを直接送っても、404 になりログインできない", async () => {
    await loginWithGoogle("first");
    const [account] = await db.select().from(accounts);
    expect(account?.idToken).toBeString();

    const response = await post("/api/auth/sign-in/social", {
      provider: "google",
      idToken: { token: account?.idToken },
    });

    expect(response.status).toBe(404);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  test.each([
    ["役割", { role: "researcher" }],
    ["参加者ID", { participantCode: "P999" }],
    ["同意の日時", { consentedAt: "2020-01-01T00:00:00Z" }],
  ])("本人が自分の%sを変えようとすると、400 で拒否され、何も変わらない", async (_, change) => {
    const cookie = await loginWithGoogle("first");
    const usersBeforeChange = await db.select().from(users);

    const response = await post("/api/auth/update-user", change, cookie);

    expect(response.status).toBe(400);
    expect(await db.select().from(users)).toEqual(usersBeforeChange);
  });
});

describe("GET /api/me", () => {
  test("ログインしていると、参加者ID・役割・同意の有無だけを返す", async () => {
    const cookie = await loginWithGoogle("first");

    const response = await requestMe(cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      participantCode: "P001",
      role: "participant",
      hasConsented: false,
    });
  });

  test("ログアウト後や別の人に古い応答が使われないように、保存を禁止する", async () => {
    const cookie = await loginWithGoogle("first");

    const response = await requestMe(cookie);

    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test("ログインしていないと、401 を返す", async () => {
    const response = await requestMe();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      code: "UNAUTHORIZED",
      message: "ログインが必要です",
    });
  });
});

test("ログインから日がたって使うと、期限を延ばした Cookie を返す", async () => {
  const cookie = await loginWithGoogle("first");
  const dayInSeconds = 24 * 60 * 60;
  // better-auth の既定の有効期間
  const sessionMaxAgeInSeconds = 7 * dayInSeconds;
  await db.update(sessions).set({ expiresAt: new Date(Date.now() + 3 * dayInSeconds * 1000) });

  const response = await requestMe(cookie);

  const [refreshedCookie] = response.headers.getSetCookie();
  expect(refreshedCookie).toStartWith("better-auth.session_token=");
  expect(refreshedCookie).toContain(`Max-Age=${sessionMaxAgeInSeconds}`);
});

describe("POST /api/consent", () => {
  test("同意すると、日時が残り、同意済みになる", async () => {
    const cookie = await loginWithGoogle("first");

    const response = await post("/api/consent", {}, cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      participantCode: "P001",
      role: "participant",
      hasConsented: true,
    });
    const [user] = await db.select().from(users);
    expect(user?.consentedAt).toBeInstanceOf(Date);
    expect(await (await requestMe(cookie)).json()).toMatchObject({ hasConsented: true });
  });

  test("同意済みの人がもう一度送っても、最初の日時が変わらない", async () => {
    const cookie = await loginWithGoogle("first");
    const firstConsentedAt = new Date("2026-01-01T00:00:00Z");
    await db.update(users).set({ consentedAt: firstConsentedAt });

    const response = await post("/api/consent", {}, cookie);

    expect(response.status).toBe(200);
    const [user] = await db.select().from(users);
    expect(user?.consentedAt).toEqual(firstConsentedAt);
  });

  test("ログインの確認のあとに別のリクエストが先に同意を記録しても、最初の日時が変わらない", async () => {
    const cookie = await loginWithGoogle("first");
    const firstConsentedAt = new Date("2026-01-01T00:00:00Z");
    // 同時に2件送るだけでは割り込みの順番が決まらず、確認と更新を分けた実装でも通ってしまう
    const auth = createAuth(db, env);
    const loadSession = auth.api.getSession;
    spyOn(auth.api, "getSession").mockImplementation((async (input: never) => {
      const session = await loadSession(input);
      await db.update(users).set({ consentedAt: firstConsentedAt });
      return session;
    }) as unknown as typeof loadSession);
    app = createApp(() => ({ db, auth }));

    const response = await post("/api/consent", {}, cookie);

    expect(response.status).toBe(200);
    const [user] = await db.select().from(users);
    expect(user?.consentedAt).toEqual(firstConsentedAt);
  });

  test("ほかの人の同意の日時は変えない", async () => {
    const cookie = await loginWithGoogle("first");
    await loginWithGoogle("second");

    await post("/api/consent", {}, cookie);

    const [secondUser] = await db.select().from(users).where(eq(users.name, "second"));
    expect(secondUser?.consentedAt).toBeNull();
  });

  test("同じドメインの別のサイトから送られると、403 を返し、同意を記録しない", async () => {
    const cookie = await loginWithGoogle("first");

    const response = await app.request(`${origin}/api/consent`, {
      method: "POST",
      headers: { cookie, origin: "http://other.localhost:5173", "sec-fetch-site": "same-site" },
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      code: "FORBIDDEN",
      message: "この操作は許可されていません",
    });
    const [user] = await db.select().from(users);
    expect(user?.consentedAt).toBeNull();
  });

  test("ログインしていないと、401 を返す", async () => {
    const response = await post("/api/consent", {});

    expect(response.status).toBe(401);
  });
});

test("無いパスは、404 と決まった形のエラーを返す", async () => {
  const response = await app.request(`${origin}/api/unknown`);

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ code: "NOT_FOUND", message: "見つかりませんでした" });
});

test("処理の途中で例外が出ると、500 を返し、中身は応答に含めない", async () => {
  const errorSpy = spyOn(console, "error").mockImplementation(() => {});
  const brokenApp = createApp(() => {
    throw new Error("秘密の情報");
  });

  const response = await brokenApp.request("/api/me");

  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    code: "INTERNAL_SERVER_ERROR",
    message: "サーバーでエラーが起きました",
  });
  errorSpy.mockRestore();
});

test("DB のエラーが起きても、メールアドレスとセッションのトークンをログに出さない", async () => {
  const cookie = await loginWithGoogle("first");
  const [session] = await db.select().from(sessions);
  const loggedTexts: string[] = [];
  const errorSpy = spyOn(console, "error").mockImplementation((...values: unknown[]) => {
    loggedTexts.push(Bun.inspect(values, { depth: 10 }));
  });

  await db.execute(sql`alter table users add constraint reject_insert check (false) not valid`);
  await expect(loginWithGoogle("second")).rejects.toThrow();
  await db.execute(sql`alter table sessions rename to renamed_sessions`);
  await requestMe(cookie);
  errorSpy.mockRestore();

  const loggedText = loggedTexts.join("\n");
  expect(loggedText).toContain("Failed query: insert into");
  expect(loggedText).toContain("Failed query: select");
  expect(loggedText).not.toContain("second@example.com");
  expect(session?.token).toBeString();
  expect(loggedText).not.toContain(session?.token ?? "");
});

test("better-auth の処理中に DB のエラーが起きると、決まった形の 500 を返し、SQL に渡した値をログに出さない", async () => {
  const cookie = await loginWithGoogle("first");
  await db.execute(sql`alter table users add constraint reject_update check (false) not valid`);
  const loggedTexts: string[] = [];
  const errorSpy = spyOn(console, "error").mockImplementation((...values: unknown[]) => {
    loggedTexts.push(Bun.inspect(values, { depth: 10 }));
  });

  const response = await post("/api/auth/update-user", { name: "secret-name" }, cookie);
  errorSpy.mockRestore();

  expect(response.status).toBe(500);
  expect(await response.json()).toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  const loggedText = loggedTexts.join("\n");
  expect(loggedText).toContain("Failed query: update");
  expect(loggedText).not.toContain("secret-name");
});
