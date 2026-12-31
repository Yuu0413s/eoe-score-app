import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import App from "./App.tsx";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html に id=root の要素がありません。");
}

const queryClient = new QueryClient({
  defaultOptions: {
    // 既定の networkMode では、通信が切れているあいだ失敗にならず、ボタンを押しても何も出ない
    queries: {
      networkMode: "always",
      retry: 1,
      refetchOnWindowFocus: true,
      // networkMode が "always" だと、既定が false に変わる
      refetchOnReconnect: true,
    },
    mutations: { networkMode: "always", retry: false },
  },
});

// ブラウザの「戻る」は、前のページを画面とメモリごと復元することがある（bfcache）。
// そのまま使うと、ログアウトした人の情報が見える。Google の画面から戻った人は、ログインのボタンを押せないまま残る
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  // 読み込み直しの応答が届くまでは、復元された画面が残る
  rootElement.hidden = true;
  window.location.reload();
});

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
