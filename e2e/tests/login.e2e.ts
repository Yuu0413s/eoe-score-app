import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

// 本物の Google の画面は開かず、「アカウントを選んだあと」の戻り先へすぐに移す。
// 戻り先を決め打ちにすると、アプリが間違った戻り先を Google に伝えていても気づけない
async function stubGoogleLogin(page: Page) {
  await page.route("https://accounts.google.com/**", async (route) => {
    const authorizeParams = new URL(route.request().url()).searchParams;
    const redirectUri = authorizeParams.get("redirect_uri");
    const state = authorizeParams.get("state");
    if (!redirectUri || !state) throw new Error("redirect_uri か state がありません");
    const callbackParams = new URLSearchParams({ code: `e2e-${randomUUID()}`, state });
    await route.fulfill({
      contentType: "text/html",
      body: `<script>location.replace("${redirectUri}?${callbackParams}")</script>`,
    });
  });
}

test("ログインしていない人には、ログイン画面が出る", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Google でログイン" })).toBeVisible();
});

test("はじめての人がログインして同意すると、ホーム画面が出る", async ({ page }) => {
  await stubGoogleLogin(page);
  await page.goto("/");

  await page.getByRole("button", { name: "Google でログイン" }).click();
  await expect(page.getByRole("heading", { name: "参加の同意" })).toBeVisible();

  await page.getByRole("button", { name: "同意して始める" }).click();
  await expect(page.getByText("参加者ID:")).toBeVisible();

  // 同意が DB に保存されていれば、読み込み直しても同意の画面には戻らない
  await page.reload();
  await expect(page.getByText("参加者ID:")).toBeVisible();
});
