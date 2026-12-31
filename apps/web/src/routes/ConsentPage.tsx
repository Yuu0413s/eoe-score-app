import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { ApiError, postConsent } from "../lib/api";
import { meQueryOptions } from "../lib/me";

// 参加の同意（初回だけ）。文面の最終版は #21 で確かめる
export function ConsentPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQueryOptions);

  const consent = useMutation({
    mutationFn: postConsent,
    onSuccess: async (updatedMe) => {
      // 次の画面に進む前に「同意した」に書き換えておく。書き換えないと、同意の画面に戻される
      queryClient.setQueryData(meQueryOptions.queryKey, updatedMe);
      await navigate({ to: "/", replace: true });
    },
    onError: async (error) => {
      // ログインの期限が切れていたら、ログインの画面に戻す
      if (error instanceof ApiError && error.status === 401) {
        queryClient.setQueryData(meQueryOptions.queryKey, null);
        await navigate({ to: "/login", replace: true });
      }
    },
  });

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-title font-semibold">参加の説明</h1>
      <p className="mt-4 text-neutral-700">
        使い始める前に、何を記録し、どう使うかをお読みください。内容に同意いただける場合は、いちばん下の「同意して始める」を押してください。
      </p>

      <Section title="記録するもの">
        <ul className="list-disc space-y-2 pl-6">
          <li>
            毎朝入力する計画（タスク名、カテゴリ、予定開始時刻、予定時間）と、計画を入力した日時
          </li>
          <li>
            Mac のアプリが自動で記録する、前面に出ているアプリ、ウィンドウ名、操作していない時間
          </li>
          <li>夜の確認で確定した実績（作業した時間帯、実施しなかったか、任意の5段階評価と理由）</li>
          <li>この説明に同意した日時</li>
        </ul>
      </Section>

      <Section title="記録の使い方">
        <ul className="list-disc space-y-2 pl-6">
          <li>作業の計画と実績を比べる研究に使います。</li>
          <li>
            計画と Mac
            の記録を突き合わせて「この時間はこのタスク」という候補を作ります。候補は、夜の確認であなたが確定するか、直します。
          </li>
          <li>
            ウィンドウ名は、あなた自身の夜の確認にだけ使います。確認を済ませた日の分はそのときに消し、確認していない分も7日たつと消します。
          </li>
        </ul>
      </Section>

      <Section title="研究者が見るもの">
        <ul className="list-disc space-y-2 pl-6">
          <li>
            研究者が見るのは、参加者IDを付けた記録と参加状況（何日分の確認を済ませたか、Mac
            からの記録が届いているか）です。
          </li>
          <li>名前とメールアドレスは含めません。ウィンドウ名も渡しません。</li>
        </ul>
        {me && (
          <p className="mt-4 text-sm text-neutral-600">
            あなたの参加者ID:{" "}
            <span className="text-base font-semibold text-neutral-900">{me.participantCode}</span>
          </p>
        )}
      </Section>

      <div className="mt-12 border-t border-neutral-200 pt-8">
        <p className="text-sm text-neutral-600">
          同意すると、同意した日時を記録します。同意しない場合は、右上の「ログアウト」から終了できます。
        </p>
        <Button
          className="mt-4 w-full sm:w-auto"
          onClick={() => consent.mutate()}
          disabled={consent.isPending}
        >
          {consent.isPending ? "記録しています" : "同意して始める"}
        </Button>
        {consent.isError && (
          <div className="mt-4">
            <ErrorMessage>
              同意を記録できませんでした（{consent.error.message}
              ）。時間をおいて、もう一度お試しください。
            </ErrorMessage>
          </div>
        )}
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-neutral-200 pt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-4 text-neutral-800">{children}</div>
    </section>
  );
}
