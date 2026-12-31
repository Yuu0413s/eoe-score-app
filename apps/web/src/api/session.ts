import { postJson } from "./request.ts";

export async function startGoogleLogin(returnPath: string): Promise<void> {
  const { url } = await postJson<{ url?: string }>("/api/auth/sign-in/social", {
    provider: "google",
    callbackURL: returnPath,
    errorCallbackURL: returnPath,
  });
  if (!url) throw new Error("Google のログイン画面の URL が返りませんでした");
  window.location.assign(url);
}

export async function logOut(): Promise<void> {
  await postJson("/api/auth/sign-out", {});
  // 画面の切り替えだけで済ませると、前の人の情報がメモリに残る
  window.location.replace("/");
}
