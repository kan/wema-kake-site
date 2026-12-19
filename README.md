# My wiki

[wema-kake](https://github.com/kan/wema-kake)（`@kanf/wema-kake`）で動く、付箋の Wiki です。Wiki の処理と画面はすべて `@kanf/wema-kake` にあり、このリポジトリが持つのは設定だけです。

| ファイル | 中身 |
| --- | --- |
| `src/config.ts` | サイトの名前、既定の言語、MCP を有効にするか、最初のページを作るか |
| `cloudflare.config.ts` | Worker の名前、バインディング、デプロイ先ごとの値（Access の設定、サイトのオリジン）。cf と Vite が読む |
| `vite.config.ts` | 開発サーバとビルドの設定。画面は `@kanf/wema-kake` のビルド済みのものを写す |
| `src/index.ts` | Worker の入口。設定を `@kanf/wema-kake` に渡すだけ |

D1 のマイグレーションは、更新の後の最初の要求のときに Worker が自分で当てます（記録は D1 の `d1_migrations`）。手で当てる手順はありません。

## ローカルでの開発

```sh
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

`http://localhost:5173/` で開けます。ローカルでは Access を通らず、`.dev.vars` の `DEV_USER_EMAIL` が利用者になります（`cloudflare.config.ts` は、開発サーバのときだけ Access の値を空にし、`DEV_USER_EMAIL` を宣言します）。D1、R2、Durable Object のローカルのデータは `.cloudflare/state` に置かれます。

## 最初のデプロイ

Cloudflare のアカウントがあれば、ほかに要るものはありません。D1 と R2 は、`cf deploy` がバインディングから作ります。

```sh
npx cf auth login
npm run deploy
```

**デプロイしただけでは、まだ使えません。** Access を設定するまで、画面と API は 500 を返します（保護のない状態で公開しないためです）。続けて、下の「Access の設定」を行います。

## Access の設定

1. Cloudflare Zero Trust で、Access アプリケーション（Self-hosted）を 1 つ作る。宛先は Worker のホスト名だけ（パスは空）、ポリシーは Allow
2. チームドメイン（`https://<team>.cloudflareaccess.com`。末尾の `/` は付けない）と AUD タグを、`cloudflare.config.ts` の `ACCESS_TEAM_DOMAIN` と `ACCESS_AUD` に書いて、`npm run deploy` でデプロイし直す
3. MCP を使うなら、そのアプリケーションの Additional settings の「OAuth」で **Managed OAuth** を有効にし、Allowed redirect URIs に、つなぐクライアントのコールバックを入れる
   - claude.ai: `https://claude.ai/api/mcp/auth_callback`
   - ChatGPT: `https://chatgpt.com/connector_platform_oauth_redirect`
   - Muse: `https://agent.meta.ai/api/hatch/oauth/callback`
   - 手元のクライアント（Claude Code など）: Allow localhost clients と Allow loopback clients を有効にする
   - 定期タスクから使うなら、Grant session duration を 1 か月（上限）にする。既定のままだと、アプリケーションのセッションの長さで切れて、そのたびにコネクタの再認可が要る
   - 1 か月にしても、期限が来れば許可は切れる。つないでから 30 日ほどでコネクタが 401 になったら、まず期限切れを疑い、クライアントの側で認可し直す
4. 未ログインの `curl` で確かめる。Managed OAuth を有効にしていれば、`/api/session` と `POST /mcp` は 401 を返し、`WWW-Authenticate` に `resource_metadata` が入る

- **Worker 単位の保護（Worker の「Access」タブの「Protect this Worker behind Access」）は使わない。** WebSocket に対応していない
- **`/mcp` を Bypass にするアプリケーションを作らない。** Access を通らないリクエストには JWT が付かないので、Worker が 401 を返す

MCP のサーバーの URL は `https://<ホスト名>/mcp` です。

## 更新

```sh
npm update @kanf/wema-kake
npm run deploy
```

`npm run deploy`（`cf deploy`）は、Vite でビルドしてから Worker をデプロイします。新しい版の D1 のマイグレーションは、デプロイの後の最初の要求で Worker が当てます。版ごとの変更と、利用側で要る作業は、wema-kake のリリースノートに書かれます。

Dependabot（`.github/dependabot.yml`）が、`@kanf/wema-kake` を含む npm の依存の更新を週に 1 度、1 本の PR にまとめて出します。PR は CI（`.github/workflows/ci.yml`）の `npm run typecheck` を通るので、設定が新しい版の型に合わなければ、マージの前に CI が失敗します。CI はデプロイしません。マージした後に、手元で `npm run deploy` します。

GitHub Actions の action は、`.github/workflows/actions.lock` が commit で固定します。`uses:` を変えたら `gh actions-lock` で作り直します（手で編集しません）。
