import { createTestDb } from "@eoe-score/db/testing";
import { createApp } from "../apps/api/src/app";
import { createAuth } from "../apps/api/src/auth";

const API_PORT = 8787;

const env = {
  BETTER_AUTH_URL: "http://localhost:5173",
  BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-e2e",
  GOOGLE_CLIENT_ID: "e2e-client-id",
  GOOGLE_CLIENT_SECRET: "e2e-client-secret",
};

const encodeJson = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

// テストごとに別の利用者になるように、Google から返る code をそのままアカウントの ID に使う
function buildGoogleIdToken(googleAccountId: string): string {
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const payload = encodeJson({
    sub: googleAccountId,
    name: "E2E テスト",
    email: `${googleAccountId}@example.com`,
    email_verified: true,
  });
  return `${header}.${payload}.signature`;
}

// Google への通信だけを偽物にする。ほかの外部への通信は、気づけるように失敗させる
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  if (request.url !== "https://oauth2.googleapis.com/token") {
    throw new Error(`想定外の通信: ${request.url}`);
  }
  const code = new URLSearchParams(await request.text()).get("code");
  if (!code) throw new Error("code がありません");
  return Response.json({
    access_token: "e2e-access-token",
    token_type: "Bearer",
    expires_in: 3600,
    id_token: buildGoogleIdToken(code),
  });
}) as typeof fetch;

// メモリ上の DB を使うので、Neon にはつながらない。サーバーを止めるとデータは消える
const { db } = await createTestDb();
const auth = createAuth(db, env);
const app = createApp(() => ({ db, auth }));

// 既定ではほかの端末からもつながるので、この端末の中だけに絞る
Bun.serve({ hostname: "localhost", port: API_PORT, fetch: app.fetch });
