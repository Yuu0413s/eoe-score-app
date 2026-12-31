import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { meQuery, recordConsent } from "../api/me.ts";
import { LogoutButton } from "../components/LogoutButton.tsx";

function ConsentSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-line border-t pt-6">
      <h2 className="font-semibold text-section">{heading}</h2>
      {children}
    </section>
  );
}

const listClassName = "mt-3 list-disc space-y-2 pl-6";

export function ConsentPage() {
  const queryClient = useQueryClient();
  const consent = useMutation({
    mutationFn: recordConsent,
    onSuccess: async (me) => {
      // 同意の前に始まった /api/me の応答があとから届くと、同意の画面に戻ってしまう
      await queryClient.cancelQueries({ queryKey: meQuery.queryKey });
      queryClient.setQueryData(meQuery.queryKey, me);
    },
    // ログインの期限が切れていたときに、ログイン画面へ移すため
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: meQuery.queryKey });
    },
  });

  return (
    <main className="page">
      <h1 className="font-semibold text-title">参加の同意</h1>
      <p className="mt-4">記録するものと使い方を読み、同意できる場合だけ始めてください。</p>
      <ConsentSection heading="記録するもの">
        <ul className={listClassName}>
          <li>Google アカウントの名前、メールアドレス、プロフィール画像の URL、アカウントの ID</li>
          <li>ログインのために Google から受け取る情報（トークン）</li>
          <li>ログインと同意をした日時、ログインに使ったブラウザと OS の種類</li>
          <li>計画（タスク名、カテゴリ、予定開始時刻、予定時間、入力した日時）</li>
          <li>
            Mac
            の記録（使っているアプリの名前、ウィンドウ名、開始と終了の時刻、操作していない時間、一時停止中か）
          </li>
          <li>実績（作業した時間、未実施か、確定した日時、任意の☆評価と理由）</li>
          <li>夜の確認を済ませた日と日時</li>
        </ul>
        <p className="mt-3">
          アカウントの情報は、ログインした時点で保存しています。同意しない場合も、研究者に申し出ると消します。
        </p>
      </ConsentSection>
      <ConsentSection heading="使い方">
        <ul className={listClassName}>
          <li>計画と、実際にかかった時間の記録を、研究のデータとして使います。</li>
          <li>Mac の記録は、どの時間にどのタスクをしたかの候補を作るために使います。</li>
          <li>
            ウィンドウ名は、本人の夜の確認にだけ使います。確認を済ませたとき、または7日たったときに消します。
          </li>
          <li>画面で消した計画も、データとしては残ります。</li>
        </ul>
      </ConsentSection>
      <ConsentSection heading="研究者が見るもの">
        <ul className={listClassName}>
          <li>
            研究者が分析のために取り出すデータには、参加者IDだけを付けます。名前、メールアドレス、ウィンドウ名は含めません。
          </li>
          <li>研究者は、夜の確認を済ませた日数と、Mac からの記録が届いているかを見ます。</li>
          <li>名前とメールアドレスは、ログイン、連絡、登録の管理に使います。</li>
          <li>タスク名と理由には、名前など個人が分かることを書かないでください。</li>
        </ul>
      </ConsentSection>
      <ConsentSection heading="参加をやめたいとき">
        <p className="mt-3">研究者に申し出ると、記録したデータを消します。連絡先は準備中です。</p>
      </ConsentSection>
      <div className="mt-8 border-line border-t pt-8">
        {consent.isError && (
          <p role="alert" className="mb-4 text-danger">
            同意を記録できませんでした。通信を確かめて、もう一度押してください。
          </p>
        )}
        <button
          type="button"
          className="button-primary"
          disabled={consent.isPending}
          onClick={() => consent.mutate()}
        >
          同意して始める
        </button>
        <LogoutButton />
      </div>
    </main>
  );
}
