import { queryOptions } from "@tanstack/react-query";
import { fetchMe } from "./api";

// 自分の情報（ログインしているか・同意したか）。画面を切り替えるたびに確かめるので、
// 一度読んだら、ログイン・ログアウト・同意で書き換えるまで使い回す
export const meQueryOptions = queryOptions({
  queryKey: ["me"],
  queryFn: fetchMe,
  staleTime: Number.POSITIVE_INFINITY,
});
