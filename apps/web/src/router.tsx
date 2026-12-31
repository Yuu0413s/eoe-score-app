import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  redirect,
} from "@tanstack/react-router";
import { ErrorPage } from "./components/ErrorPage";
import { meQueryOptions } from "./lib/me";
import { AppLayout } from "./routes/AppLayout";
import { ConsentPage } from "./routes/ConsentPage";
import { HomePage } from "./routes/HomePage";
import { LoginPage } from "./routes/LoginPage";

// 画面の並び（URL と画面の対応）。親の画面の beforeLoad が先に動くので、
// 「ログインしているか」「同意したか」を親で確かめて、子の画面すべてに効かせる
//
// root
// ├── /login          ログイン（ログイン済みなら / に移す）
// └── (authed)        ここから下はログインが必要
//     ├── /consent    参加の同意（同意済みなら / に移す）
//     └── (consented) ここから下は同意が必要
//         └── /       今日の計画（#5 で作る）

type RouterContext = { queryClient: QueryClient };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  // 知らない URL は / に移す。ログインや同意がまだなら、そこからさらに移される
  notFoundComponent: () => <Navigate to="/" replace />,
  errorComponent: ErrorPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  validateSearch: (search: Record<string, unknown>): { error?: string } =>
    typeof search.error === "string" ? { error: search.error } : {},
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions);
    if (me) {
      throw redirect({ to: "/", replace: true });
    }
  },
  component: LoginPage,
});

const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "authed",
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions);
    if (!me) {
      throw redirect({ to: "/login", replace: true });
    }
    // 子の画面の beforeLoad で使えるように渡す
    return { me };
  },
  component: AppLayout,
});

const consentRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: "/consent",
  beforeLoad: ({ context }) => {
    if (context.me.hasConsented) {
      throw redirect({ to: "/", replace: true });
    }
  },
  component: ConsentPage,
});

const consentedRoute = createRoute({
  getParentRoute: () => authedRoute,
  id: "consented",
  beforeLoad: ({ context }) => {
    if (!context.me.hasConsented) {
      throw redirect({ to: "/consent", replace: true });
    }
  },
});

const homeRoute = createRoute({
  getParentRoute: () => consentedRoute,
  path: "/",
  component: HomePage,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  authedRoute.addChildren([consentRoute, consentedRoute.addChildren([homeRoute])]),
]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
