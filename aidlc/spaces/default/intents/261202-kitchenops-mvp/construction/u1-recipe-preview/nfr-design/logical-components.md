# 生成と表示の責務

| 境界 | 入力と成果物 | 失敗時の影響 |
|---|---|---|
| CatalogCli | 許可されたサンプル定義を読取り、RecipeCompilerへ渡す。確定したGitリビジョンを添えてカタログを書き出す | 一時ファイルへの生成に成功した後に同じディレクトリで置換し、失敗は従来の成果を残す。CIは以前の成果物を今回の成功として配らない |
| RecipeCompiler | 全定義、人数を検査し、順序付きの料理・元分量・警告を返す。UIやファイル操作へ依存しない | 診断に定義・工程・材料の位置を返す。無効データをアプリへ渡さない |
| KitchenApp | コンパイル済み定義から人数に応じたプレビューを描画。静的ファイルで配信する | 読み取れない入力は表示失敗として伝え、投入済み状態を生成しない |

**NFR3.2・NFR3.3**　スキーマ、コンパイラー、CLI、表示層を分け、換算・参照解決は同じ実装を利用する。単体・CLI統合・静的配信を使う実ブラウザーの順に計測範囲を広げる。CIでは実装を含めて行80%のカバレッジ閾値、ESLint、型検査、ビルド、E2Eをすべて通す。公開用生成物・テスト・型だけの定義は実装カバレッジから除く。

[表示条件](../nfr-requirements/performance-requirements.md)・[入力と配布](../nfr-requirements/security-requirements.md)・[技術選択](../nfr-requirements/tech-stack-decisions.md)・[機能仕様](../functional-design/functional-spec.md)・[契約](../../../inception/contract-design/contract-summary.md)。
