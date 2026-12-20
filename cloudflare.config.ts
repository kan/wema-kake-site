// Worker の設定（cf と @cloudflare/vite-plugin が読む。wrangler.jsonc から移した。kan/wema-kake#148）。
//
// 本番の値（Worker の名前、ホスト名、D1 の ID、Access の値）をここに直接書く。どれも秘密値ではない
// 識別子。**このリポジトリは public なので、秘密値（API トークンなど）は書かないこと。**
//
// mode で分ける。`vite dev`（開発サーバ）は development、`vite build` と `cf deploy` は production。
// - development: Access の値を空にし、DEV_USER_EMAIL（.dev.vars）を宣言する。D1、R2、DO はローカル
//   （.cloudflare/state）を使う
// - それ以外: 本番の値。DEV_USER_EMAIL は宣言しない（本番の Worker に載せない）
//
// D1 のマイグレーションは Worker が自分で当てる（@kanf/wema-kake 0.2.0 から）。migrations_dir に
// 当たる設定は無く、要らない
import { bindings, defineConfig, exports } from 'cf/config';

/**
 * Worker の名前。**今の本番と同じにする**（Durable Object のデータは、Worker の名前とクラス名に
 * 結び付いている）
 */
const NAME = 'wema';

export default defineConfig(({ mode }) => {
  const dev = mode === 'development';
  return {
    worker: {
      name: NAME,
      compatibilityDate: '2026-10-01',
      entrypoint: './src/index.ts',
      // workers.dev のホスト名と、プレビュー用の URL は出さない。Access のアプリケーションは本番の
      // ホスト名にしか掛けないので、保護の外に同じ Worker の入口を作らない
      workersDev: false,
      previewUrls: false,
      // 本番のホスト名。Access のアプリケーションの Destinations も、このホスト名の 1 つだけにする
      domains: ['wema.fushihara.net'],
      // 画面は @kanf/wema-kake のビルド済みのもの（vite.config.ts の publicDir）。
      // **runWorkerFirst は true のままにすること。** API に当たらないリクエストも Worker が受け、
      // 認証を通してから画面を返す
      assets: {
        notFoundHandling: 'single-page-application',
        runWorkerFirst: true,
      },
      // **バインディングの名前（PAGE / DB / IMAGES / ASSETS）は変えないこと。** @kanf/wema-kake が
      // この名前で読む
      env: {
        // Cloudflare Access の設定。開発サーバでは空にし、DEV_USER_EMAIL を使わせる
        // （両方が空でないと、DEV_USER_EMAIL は無視される）
        ACCESS_TEAM_DOMAIN: bindings.text(dev ? '' : 'https://kanf.cloudflareaccess.com'),
        ACCESS_AUD: bindings.text(
          dev ? '' : '7393ea1ffcaea69263c01bd8b03cd5be43b52795327452ae05e4fb8dd96df2f4',
        ),
        // 付箋の中の絶対 URL のリンクを、ページ間のリンクとして拾うのに使う
        SITE_ORIGIN: bindings.text(dev ? '' : 'https://wema.fushihara.net'),
        // 開発サーバの変更の主体（.dev.vars から読む）。本番には宣言しない
        ...(dev ? { DEV_USER_EMAIL: bindings.secret() } : {}),
        DB: bindings.d1({ name: 'wema-kake', id: '432b7802-a532-44e8-b76b-0d4d922458a9' }),
        IMAGES: bindings.r2({ name: 'wema-kake-images' }),
        // ページごとの Durable Object（src/index.ts が再 export する PageDO）
        PAGE: bindings.durableObject({ worker: NAME, exportName: 'PageDO' }),
        ASSETS: bindings.assets(),
      },
      // 今ある DO のクラス。wrangler.jsonc の migrations（tag v1、new_sqlite_classes）で作ったので
      // sqlite。**クラス名を変えないこと**（保存してあるページに届かなくなる）
      exports: {
        PageDO: exports.durableObject({ storage: 'sqlite' }),
      },
    },
  };
});
