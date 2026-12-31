import { useMutation } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { authClient } from "../lib/auth-client";

const routeApi = getRouteApi("/login");

export function LoginPage() {
  // Google から戻ってきたときにログインに失敗していると、better-auth が ?error=… を付けて /login に戻す
  const hasCallbackError = routeApi.useSearch({ select: (search) => Boolean(search.error) });

  const signIn = useMutation({
    mutationFn: async () => {
      // 成功すると better-auth が Google のログイン画面に移す。戻り先は同意の有無で切り替わる / にする
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: "/login",
      });
      if (error) {
        throw new Error(error.message ?? "ログインを始められませんでした");
      }
    },
  });

  const { reset } = signIn;
  useEffect(() => {
    // Google の画面からブラウザの「戻る」で戻ると、押したあとの状態のまま表示されることがある
    // （ページがそのまま保存されている）。そのときはボタンを押せる状態に戻す
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        reset();
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [reset]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-12">
      <h1 className="text-title font-semibold">eoe-score</h1>
      <p className="mt-4 text-neutral-700">
        日々の作業の計画と実績を記録します。Google アカウントでログインしてください。
      </p>
      <p className="mt-2 text-sm text-neutral-600">
        初めての方は、ログインのあとに参加の説明を読んで同意すると、使い始められます。
      </p>

      <Button
        className="mt-8 w-full"
        onClick={() => signIn.mutate()}
        // 移動が始まるまでの間に、二度押しされないようにする
        disabled={signIn.isPending || signIn.isSuccess}
      >
        {signIn.isPending || signIn.isSuccess ? "Google に移動しています" : "Google でログイン"}
      </Button>

      {(signIn.isError || hasCallbackError) && (
        <div className="mt-4">
          <ErrorMessage>
            ログインできませんでした。時間をおいて、もう一度お試しください。
          </ErrorMessage>
        </div>
      )}
    </main>
  );
}
