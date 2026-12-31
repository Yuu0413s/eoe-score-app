import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // スマホのホーム画面に追加できるようにする（manifest と Service Worker を作る）
    VitePWA({
      // 新しい版を公開したら、次に開いたときに自動で入れ替える
      registerType: "autoUpdate",
      includeAssets: ["apple-touch-icon.png"],
      manifest: {
        name: "eoe-score",
        short_name: "eoe-score",
        description: "日々の作業の計画と実績を記録する",
        lang: "ja",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#ffffff",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Service Worker は、知らない URL を開いたときに index.html を返す。
        // /api/* は API の Worker に届けたい（Google から戻る /api/auth/callback/* も含む）ので、対象から外す。
        // API の応答は、ログアウトしたあとや別の人に前の人の情報が出ないよう、保存しない
        navigateFallbackDenylist: [/^\/api(\/|$)/],
      },
    }),
  ],
  server: {
    // 本番では同じドメインの /api/* が API の Worker に届く。
    // 開発中も同じ形にするため、/api を wrangler dev（既定のポート 8787）に中継する
    proxy: {
      "/api": "http://localhost:8787",
    },
  },
});
