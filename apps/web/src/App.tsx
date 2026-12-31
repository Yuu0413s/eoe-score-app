import { useQuery } from "@tanstack/react-query";
import { Navigate, Route, Routes } from "react-router";
import { meQuery } from "./api/me.ts";
import { ConsentPage } from "./routes/ConsentPage.tsx";
import { HomePage } from "./routes/HomePage.tsx";
import { LoginPage } from "./routes/LoginPage.tsx";

// 画面ごとに判定を書くと、書き忘れた画面が未同意でも開けるので、ログインと同意はここでだけ確かめる。
// /login のような URL に移さないのは、開こうとした URL を残し、ログインと同意のあとにその画面を出すため
function App() {
  const { data: me, isPending, refetch } = useQuery(meQuery);

  if (isPending) {
    return (
      <main className="page">
        <p role="status" className="text-ink-muted">
          読み込み中
        </p>
      </main>
    );
  }
  // isError で分けると、裏での再取得に一度失敗しただけで、入力中の画面が消える
  if (me === undefined) {
    return (
      <main className="page">
        <p role="alert" className="text-danger">
          サーバーにつながりませんでした。
        </p>
        <button type="button" className="button-primary mt-6" onClick={() => refetch()}>
          もう一度読み込む
        </button>
      </main>
    );
  }
  if (me === null) return <LoginPage />;
  if (!me.hasConsented) return <ConsentPage />;

  return (
    <Routes>
      <Route path="/" element={<HomePage participantCode={me.participantCode} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
