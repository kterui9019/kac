# 開発手順の確認

## Q1. [開発担当] 統合先と履歴

A. 短期ブランチの変更をひとまとまりのコミットにしてmainへ統合する
B. 変更ごとのコミットを残してmainへ統合する
X. Other (please specify)

[Answer]: A

## Q2. [開発担当] 最初の動作確認

A. 小さな一品をYAML入力から画面表示まで通す進め方を標準にする
B. 最小構成を先に通す方針は案件ごとに選ぶ
X. Other (please specify)

[Answer]: A

## Q3. [開発担当] テストの順序

A. 各層を実装した直後にその層のテストを書く。行カバレッジ80%以上、マージ前にCIを通す
B. 各層のテストを先に書く。行カバレッジ80%以上、マージ前にCIを通す
X. Other (please specify)

[Answer]: A

## Q4. [開発担当] 配布

A. mainで静的成果物を更新する。配布先未設定ならローカルで受け入れ、設定済みの検証環境には自動配布、本番は承認後に配布する
B. 静的成果物を更新し、設定済みの検証環境への配布にも事前承認を求める
X. Other (please specify)

[Answer]: A

## Q5. [開発担当] コードスタイル

A. TypeScriptはPrettierで整形し、ESLintをCIで実行する
B. リポジトリで別の整形・チェック方法を指定する
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 短期ブランチを変更単位でまとめてmainに統合する。
- 入力から表示まで動く最小構成を先に作ることを標準にする。
- 各層の実装直後にテストし、行カバレッジ80%以上とマージ前のCI実行を求める。
- mainで静的成果物を更新する。検証環境が設定済みなら自動配布し、本番は承認後に配布する。配布先未設定ならローカル動作で受け入れる。
- Prettierで整形し、ESLintをCIで実行する。

この5項目で開発手順を文書化してよいですか？

- Looks correct
- Request changes

[Answer]: Looks correct
