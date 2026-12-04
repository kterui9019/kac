# 1品の表示に使う技術
- **NFR3.2** TypeScriptで純粋なコンパイラーを作り、CLIとNext.js静的出力から共有する。YAMLを入力とし、Zodで未知の版・型・必須フィールドを検証する。CLIだけがローカルファイルを読み書きする。動作中のアプリにサーバーやデータベースを用意する必要がないため、静的配布を採用した。
- **NFR3.3** Vitestの行カバレッジをU1の実行ソースで計測する。未読み込みの実装も対象とし、生成物・型のみ・試験器材・フレームワーク生成ファイルを除く。CIは80%未満、型検査・ESLint・ブラウザー試験・ビルドのいずれかの失敗で失敗する。Playwrightで静的配信の実物を操作する。ロックファイルで依存を固定する。
- 画面で入力YAMLを再解析する代案は、ローカルとCLIの検証経路が分かれる。サーバー生成は起動・ホスティングが追加で必要になるので今回の家庭内利用に合わない。

[機能仕様](../functional-design/functional-spec.md)・[要件](../../../inception/requirements-analysis/requirements.md)・[契約](../../../inception/contract-design/contract-summary.md)。
