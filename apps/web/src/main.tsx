import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { createAppRouter } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    // 失敗したら、画面にエラーを出す前に1回だけやり直す（既定は3回で、待ち時間が長くなる）
    queries: { retry: 1 },
  },
});
const router = createAppRouter(queryClient);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("index.html に id=root の要素がありません。");
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
