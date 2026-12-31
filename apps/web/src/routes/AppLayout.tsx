import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Outlet, useNavigate } from "@tanstack/react-router";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { authClient } from "../lib/auth-client";
import { meQueryOptions } from "../lib/me";

// ログインした人の画面の枠。上の帯に参加者IDとログアウトを置く
export function AppLayout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQueryOptions);

  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut();
      if (error) {
        throw new Error(error.message ?? "ログアウトできませんでした");
      }
    },
    onSuccess: async () => {
      // 前の人の情報が画面に残らないよう、読み込んだものをすべて捨てる
      queryClient.clear();
      await navigate({ to: "/login", replace: true });
    },
  });

  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-2">
          <span className="whitespace-nowrap font-semibold">eoe-score</span>
          <div className="flex items-center gap-4">
            {me && (
              <span className="whitespace-nowrap text-sm text-neutral-600">
                {/* 幅の狭いスマホでは、見出しの文字を画面読み上げだけに残し、横にはみ出さないようにする */}
                <span className="max-xs:sr-only">参加者ID </span>
                <span className="text-neutral-900">{me.participantCode}</span>
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
            >
              ログアウト
            </Button>
          </div>
        </div>
      </header>

      {signOut.isError && (
        <div className="mx-auto max-w-2xl px-4 pt-4">
          <ErrorMessage>ログアウトできませんでした。もう一度お試しください。</ErrorMessage>
        </div>
      )}

      <Outlet />
    </div>
  );
}
