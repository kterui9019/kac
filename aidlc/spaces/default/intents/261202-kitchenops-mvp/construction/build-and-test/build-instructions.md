# KitchenOps のビルド

Node.js 24 と npm を使う。リポジトリのルートで `npm ci` を実行し、Git 管理下のソースから同じリビジョンのサンプル献立を生成する。

```sh
npm run validate -- --local
npm run compile
npm run diff
npm run lint
npm run typecheck
npm test
npm run build
```

`out/` が静的サイト。ブラウザーで試す場合は `npm start` で配信する。Pages 用はビルドと配信の両方に `NEXT_PUBLIC_BASE_PATH=/kac` を指定する。公開パスのまま `node --import tsx scripts/verify-export.ts` を実行し、許可されたファイルと内容が一致することを確認する。リビジョン不一致時は同じチェックアウトで再生成する。詳細は各単位の `code-generation/code-generation-plan.md`、`unit-test-instructions.md`、`code-summary.md` に記載した。
