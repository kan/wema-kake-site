# wema-kake-site

付箋の Wiki [wema-kake](https://github.com/kan/wema-kake)（npm: `@kanf/wema-kake`）を、`https://wema.fushihara.net` で動かすための設定のリポジトリ。Cloudflare Workers で動く。

**Wiki の処理、画面、D1 のマイグレーションは、すべて `@kanf/wema-kake` にある。** このリポジトリは設定を渡すだけなので、機能の追加や不具合は `kan/wema-kake` のリポジトリで直し、ここでは版を上げて取り込む。`node_modules/` の中は編集しない。

## 構成

| ファイル | 中身 |
| --- | --- |
| `cloudflare.config.ts` | Worker の名前、ホスト名、バインディング、Access の値。cf と `@cloudflare/vite-plugin` が読む |
| `vite.config.ts` | 開発サーバとビルド。画面は `node_modules/@kanf/wema-kake/dist/web` を `publicDir` で直接指す |
| `src/index.ts` | Worker の入口。`createWemaKake(config)` を default export し、`PageDO` を再 export する |
| `src/config.ts` | サイトの名前、既定の言語、MCP の有無など（`WemaKakeConfig`） |
| `.cloudflare/` | ビルドの出力、ローカルのデータ、生成した型。git に入れない |

- デプロイ先ごとの値（Access、`SITE_ORIGIN`）は `src/config.ts` ではなく `cloudflare.config.ts` の `env` に書く
- 設定の項目、バインディング、互換の決まりの詳細は、`kan/wema-kake` の [docs/package.md](https://github.com/kan/wema-kake/blob/main/docs/package.md) にある
- セットアップ、Access の設定、更新の手順は `README.md` にある。手順が変わる変更では `README.md` も直す

## コマンド

| コマンド | 内容 |
| --- | --- |
| `npm ci` | 依存を lockfile のとおりに入れる |
| `npm run dev` | 開発サーバ（`http://localhost:5173/`）。先に `.dev.vars.example` を `.dev.vars` にコピーする |
| `npm run typecheck` | `cf workers types` で型を作り直してから `tsc --noEmit` を実行する |
| `npm run build` | `.cloudflare/output` にビルドする |
| `npx cf deploy --dry-run` | デプロイせずに、バインディングの一覧を確かめる |
| `npm run deploy` | **本番へデプロイする** |

- テストは無い。変更したら `npm run typecheck` と `npm run build` を通す。CI が実行するのは `typecheck` だけなので、ビルドは手元で確かめる
- `cloudflare.config.ts` を変えたら `npx cf deploy --dry-run` も実行し、`DEV_USER_EMAIL` が載っていないことと、D1 と R2 が今のものを指していることを確かめる
- **`npm run deploy` は、ユーザーの承認を得てから実行する。** 本番の Wiki がその場で置き換わる。CI はデプロイしないので、main に入れただけでは本番に反映されない
- D1 のマイグレーションを手で当てる手順は無い。デプロイの後の最初の要求で Worker が当てる

## 変えてはいけない設定

次の値を変えると、保存してあるデータに届かなくなるか、認証の外に入口ができる。

- **Worker の名前（`NAME` の `wema`）と、DO のクラス名 `PageDO` を変えない。** Durable Object のデータは、この 2 つに結び付いている
- **D1 の `name` と `id`、R2 の `name` を変えない、省かない。** 今のデータを指している。`@kanf/wema-kake` の雛形は省いているが、雛形に合わせない
- **バインディングの名前（`PAGE` / `DB` / `IMAGES` / `ASSETS`）を変えない。** パッケージがこの名前で読む
- **`runWorkerFirst` は `true` のままにする。** 画面のアセットも、Worker が認証を通してから返すため
- **`workersDev` と `previewUrls` は `false` のままにする。** Access が掛かっているのは本番のホスト名だけなので、有効にすると Access の外に入口ができる
- **`DEV_USER_EMAIL` は `mode` が `development` のときだけ宣言する。** 本番の Worker に載せない
- **`vite.config.ts` に `server.fs.deny` を書かない。** Vite の既定の一覧を置き換えてしまう。`.dev.vars` などはプラグインが除外する

## 公開リポジトリとしての注意

**このリポジトリは public。** 秘密値（API トークン、パスワード、秘密鍵など）を、コード、コメント、コミットメッセージに書かない。ローカルの秘密値は `.dev.vars` に置く（git に入れない）。`cloudflare.config.ts` にあるホスト名、D1 の ID、Access のチームドメインと AUD は、秘密値ではない識別子として置いている。

## 依存の更新と GitHub Actions

- Dependabot が npm と GitHub Actions の更新を、それぞれ週に 1 本の PR にまとめて出す。マージは squash
- `@kanf/wema-kake` を上げるときは、リリースノートで利用側に要る作業を確かめる
- **`.github/workflows/actions.lock` を手で編集しない。** workflow の `uses:` を変えたら、リポジトリのルートで `gh actions-lock` を実行し、書き換わった workflow と lockfile を一緒にコミットする。`verify-lockfile.yml` が食い違いを検査する
