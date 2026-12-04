# 1品プレビューの実装結果

きゅうりの塩レモン和えをYAMLからコンパイルし、料理名、器具、材料の量と単位、6工程を静的HTMLに描画した。分量換算は料理と味付けの各基準人数を使う。CLIと画面で同じコンパイラーを利用する。

- 定義・型と展開はdata、src/domain、src/compiler、表示はsrc/app、入出力と静的配信はscripts、試験はtests、CIは.github/workflowsに追加した。[全変更パス](source-manifest.json)。
- 入力検証・コンパイル・静的ビルド・型検査・ESLintは成功。単体・統合50件、実Chrome E2E 6件成功。行カバレッジ86.05%（321/373）。この環境ではChromeにOS実行許可が必要で、ブラウザー試験は許可済みの `npx playwright test` で確認した。
- 家電設定・味付けフェーズの操作を検証し、入力エラーにはコード、定義パス、対象ID、理由を添える。PRでは各版のコンパイラーの生成結果を比較し、配布時は許可パスに含まれない私用ファイルを拒否する。意味のないマップ順序を正規化し、料理・工程の並び順は維持する。
- 320・360・800 CSS pxで表示を確認し、360pxで料理名の末尾だけが改行されていたため見出しを調整した。2人・4人の分量と5人の警告を確認。人数別の試験ページは専用の出力に分離した。
- GitHub Actions上での実行、Galaxy実機、実食は未検証。週間献立・調理の進行・オフライン復帰は後続単位で実装する。

[実装計画](code-generation-plan.md)・[機能仕様](../functional-design/functional-spec.md)・[要件](../../../inception/requirements-analysis/requirements.md)・[実装単位](../../../inception/units-generation/unit-of-work.md)。
