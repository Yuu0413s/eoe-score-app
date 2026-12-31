import { useQueryClient } from "@tanstack/react-query";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { Button } from "./Button";

// 画面を開くときに、/api/me が読めなかったとき（サーバーにつながらないなど）に出す
export function ErrorPage({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-12">
      <h1 className="text-xl font-semibold">画面を開けませんでした</h1>
      <p className="mt-4 text-neutral-700">
        {error instanceof Error ? error.message : "エラーが起きました"}
        。ネットにつながっているかを確かめて、もう一度お試しください。
      </p>
      <Button
        className="mt-8 w-full"
        onClick={async () => {
          // 失敗した結果を捨ててから、今の画面を読み込み直す
          await queryClient.resetQueries();
          await router.invalidate();
        }}
      >
        もう一度読み込む
      </Button>
    </main>
  );
}
