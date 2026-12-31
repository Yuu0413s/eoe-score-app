import { createAuthClient } from "better-auth/client";

// ログインとログアウトだけに使う。自分の情報は /api/me から読む（lib/api.ts）。
// baseURL を渡さないと、better-auth は環境変数から URL を探すので、今開いているドメインを渡す。
// basePath は既定の /api/auth（apps/api の auth.ts と同じ）
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  basePath: "/api/auth",
});
