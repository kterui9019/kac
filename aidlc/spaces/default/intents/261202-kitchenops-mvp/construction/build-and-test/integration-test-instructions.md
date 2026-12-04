# 結合と実ブラウザーの検証

Vitest は `npm test` で CLI・コンパイラー・調理進行・保存の境界を検証し、プロジェクト全体の行カバレッジ80%以上を要求する。ブラウザーは CI で `npx playwright install --with-deps chromium` で準備する。macOS ではインストール済みの Chrome も使える。

```sh
npm run test:e2e
NEXT_PUBLIC_BASE_PATH=/kac npm run test:e2e
```

最初のコマンドはルート配信を検証する。2番目は本番用の公開サンプルを /kac/ にマウントし、週間献立、人数別プレビュー、調理、中断復帰と振り返りを確認する。配信先の外へのリクエスト、アイコンと manifest、サービスワーカーの配下、更新失敗後のオフライン再開も確認する。Playwright がテスト用サーバーを起動するためポート4173を空ける。
