# eoe-score

日々の作業について、計画（いつ・何分やるつもりか）と実績（実際にいつ・何分やったか）を、なるべく手入力なしで記録するシステム。

- 設計: `docs/design/eoe-score.md`
- DB設計: `docs/design/db-eoe-score.md`

## はじめかた

```sh
bun install
cp .env.example .env   # 値は Neon の画面から写す
bun run db:check-connection   # dev ブランチのホスト名と、2つの database= が同じことを確かめる
bun run db:migrate
```

次に、Google の OAuth クライアント（Google ログインを使うための登録）を作る。画面の名前や並びは変わることがある。

1. Google Cloud の画面でプロジェクトを作り、OAuth の同意画面を設定する
2. 種類が「ウェブ アプリケーション」の OAuth クライアントを作る
   - 承認済みのリダイレクト URI: `http://localhost:5173/api/auth/callback/google`
3. `apps/api/.dev.vars` を作り、`DATABASE_URL`（`.env` と同じ値）と、`.env.example` の「ログイン」の4つを書く

```sh
bun run dev:api        # 別のターミナルで
bun run dev:web
```

Web は http://localhost:5173 、API は http://localhost:8787/api/health で開ける。

### ログインする（画面ができるまで）

ログインの画面はまだない（#2 で作る）。それまでは、http://localhost:5173 を開き、ブラウザの開発者ツールのコンソールで次を実行する。Google のログイン画面に移る。

```js
const response = await fetch("/api/auth/sign-in/social", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ provider: "google", callbackURL: "/" }),
});
location.href = (await response.json()).url;
```

戻ってきたら http://localhost:5173/api/me を開く。自分の参加者ID（`participantCode`）・役割・同意の有無が出る。

## よく使うコマンド

```sh
bun run test
bun run typecheck
bun run lint
bun run format
```

## 研究者の役割を付ける

新しく登録した人の役割は、全員 `participant`（参加者）になる。研究者にする人には、先に一度ログインして `/api/me` を開き、自分の参加者IDを確かめてもらう。そのあと、Neon の画面で次の SQL を実行する。

```sql
update users set role = 'researcher'
where participant_code = 'P…'
returning participant_code, name, email;
```

出てきた1行の名前が、本人のものかを確かめる。違ったら、同じ参加者IDの役割を `participant` に戻す。

メールアドレスでは指定しない。Google のメールアドレスが変わっても `users` のものは登録したときのままなので、そのアドレスを前に使っていた別の人を、研究者にするおそれがある。

研究者にも参加者IDが1つ付く。

## ログインできない人を直す

`error=account_not_linked` でログインできないときは、登録が途中で失敗し、`users` の行だけが残っている可能性がある。Neon の画面で次の SQL を実行し、もう一度ログインしてもらう。参加者IDは新しい番号になる。

```sql
delete from users
where email = lower('…')
  and not exists (select 1 from accounts where accounts.user_id = users.id);
```

0行だったときは、登録の失敗ではなく、同じメールアドレスが別の人に割り当て直された可能性がある。行を消すと元の人の記録も失われるので、消さずに対応を考える。
