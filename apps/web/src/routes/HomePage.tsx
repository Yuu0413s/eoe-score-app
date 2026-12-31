import { LogoutButton } from "../components/LogoutButton.tsx";

// 仮の画面。#5 で今日の計画の画面に置き換える
export function HomePage({ participantCode }: { participantCode: string }) {
  return (
    <main className="page">
      <h1 className="font-semibold text-title">eoe-score</h1>
      <p className="mt-4">参加者ID: {participantCode}</p>
      <p className="mt-2 mb-8">計画を入力する画面は準備中です。</p>
      <LogoutButton />
    </main>
  );
}
