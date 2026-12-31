import type { ReactNode } from "react";

// 操作に失敗したことを伝える。role="alert" で、画面読み上げソフトにもすぐ伝わる
export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      {children}
    </p>
  );
}
