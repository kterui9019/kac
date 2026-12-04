# チームの開発手順

## Way of Working

- **Integration branch**: main

`main` から短期ブランチを作る。マージするときは、一まとまりの変更を1コミットにまとめる。

## Walking Skeleton

入力から画面表示まで実際に動く最小構成を先に作る。KitchenOpsでは、1品のレシピをYAMLで定義し、CLIで検証・コンパイルしてアプリの画面に表示する。最初の段階からCIで検証する。

## Testing Posture

- **Methodology**: test-after
- **Ordering**: 各層を実装した直後に、その層のテストを書いて実行する。
- **Methodology evidence**: 開発手順の質問3で、実装した層ごとにテストを書く順序を選んだ。
- 行カバレッジを80%以上に保ち、マージ前にCIを通す。

## Deployment

`main` にマージするたびに静的成果物を更新する。配布先が未設定ならローカルで起動・ビルドして受け入れる。設定済みの検証環境には自動配布し、本番へは人の承認を受けてから配布する。

## Code Style

TypeScriptはPrettierで整形し、ESLintをCIで実行する。
