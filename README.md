# 食材管理＆レシピ（GitHub Pages版）

レシピ・週間献立・食材在庫を YAML で管理し、GitHub Actions でビルドして GitHub Pages に公開する静的サイトです。

公開URL: https://kterui9019.github.io/kac/

## データの持ち方（YAML が正本）

| データ | ファイル |
|---|---|
| レシピ | `data/recipes/<slug>.yaml`（1レシピ1ファイル） |
| 献立 | `data/plan.yaml`（日付ごとに `date` / `recipe`（slug）/ `note` / `done`） |
| 在庫 | `data/inventory.yaml`（`name` / `qty` / `unit` / `storage`（freezer・fridge・pantry）/ `expiresOn` / `note`） |
| 料理写真 | `images/<名前>.jpg`（レシピ YAML の `image` から参照。無くても表示は崩れない） |

## 更新方法

1. 対象の YAML を編集する（新しいレシピは `data/recipes/` にファイルを追加）。
2. プルリクエストを作成して main にマージする。
3. GitHub Actions（`Deploy to GitHub Pages`）が自動でビルド・公開する。

写真を追加する場合は `images/` にファイルを置き、レシピ YAML の `image` にパス（例: `images/nikujaga.png`）を書く。

## ローカル開発

```sh
npm install
npm run dev     # YAML → JSON 変換のうえ開発サーバー起動
npm run build   # dist/ に静的サイトを生成
```

ビルド時に `scripts/build-data.mjs` が YAML を `src/generated/data.json` に変換し、アプリはそれを読み込みます。

## 技術構成

- Vite + React + TypeScript + Tailwind CSS v4
- デザイン: 紙白 #fdfcfa / 墨 #1c1a17 / 朱色 #c73e1d / 抹茶 #5c7351、見出し Shippori Mincho・本文 Zen Kaku Gothic New
- 閲覧専用の静的サイトです（編集は GitHub 上の YAML 編集＋PR で行います）
