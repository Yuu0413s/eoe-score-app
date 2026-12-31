import { useMutation } from "@tanstack/react-query";
import { useLocation } from "react-router";
import { startGoogleLogin } from "../api/session.ts";

// URL の文字をそのまま画面に出すと、細工したリンクで好きな文章を表示できてしまう
function toLoginErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case "access_denied":
      return "Google の画面でログインが取り消されました。使うにはログインしてください。";
    case "account_not_linked":
      return "このアカウントではログインできません。研究者に連絡してください。";
    default:
      return "ログインできませんでした。もう一度ログインしてください。";
  }
}

// better-auth が戻り先として断る形（// で始まるパスと、パスの中の %2F・%5C）。そのまま渡すとログインを始められない
const REJECTED_RETURN_PATH_PATTERN = /^\/\/|%2f|%5c/i;

// error を残したまま戻り先にすると、次のログインに成功しても URL に前の error が残る
function buildReturnPath(pathname: string, search: string): string {
  if (REJECTED_RETURN_PATH_PATTERN.test(pathname)) return "/";

  const searchParams = new URLSearchParams(search);
  searchParams.delete("error");
  searchParams.delete("error_description");
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function LoginPage() {
  const { pathname, search } = useLocation();
  const errorCode = new URLSearchParams(search).get("error");
  const login = useMutation({
    mutationFn: () => startGoogleLogin(buildReturnPath(pathname, search)),
  });

  // 成功してから Google の画面が出るまでにもう一度押すと、照合用の Cookie が上書きされ、ログインに失敗する
  const isLeavingForGoogle = login.isPending || login.isSuccess;

  return (
    <main className="page">
      <h1 className="font-semibold text-title">eoe-score</h1>
      <p className="mt-4">1日の作業の計画と、実際にかかった時間を記録します。</p>
      <p className="mt-4 text-ink-muted text-note">
        ログインすると、Google アカウントの名前、メールアドレス、プロフィール画像の URL
        などを保存します。
      </p>
      {errorCode && !login.isError && (
        <p role="alert" className="mt-6 text-danger">
          {toLoginErrorMessage(errorCode)}
        </p>
      )}
      {login.isError && (
        <p role="alert" className="mt-6 text-danger">
          ログインを始められませんでした。通信を確かめて、もう一度押してください。
        </p>
      )}
      <button
        type="button"
        className="button-primary mt-8"
        disabled={isLeavingForGoogle}
        onClick={() => login.mutate()}
      >
        Google でログイン
      </button>
    </main>
  );
}
