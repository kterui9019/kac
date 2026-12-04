## Summary

- Builds: YAMLの1品をスマホに表示し、食材・調味料の分量と工程を確認できるプレビュー。
- Touches: data/、src/domain・compiler・app、scripts/、tests/、Next.js・テスト設定、GitHub Actions。
- Tests: スキーマ・コンパイラー・CLIで各5〜8ケース、画面で5ケース以上。行カバレッジ80%以上。

## 実装と確認

- [x] Step 1 — US4.1。Next.jsの静的出力、TypeScript、YAML、Zod、tsx、VitestとV8カバレッジ、Playwright、ESLint、Prettierの設定を用意する。必要なnpmパッケージを導入しロックファイルを生成する。node_modules、.next、out、自動生成カタログ、テスト出力をGit管理から除くため、既存.gitignoreに追記する。検証CLIと静的ビルドをnpmスクリプトから再現できるようにする。
- [x] Step 2 — US1.1。src/domainとdataにPlaybook（id、name、順序付きphasesとsource・許容action）、Flavor（id、name、baseServings、ingredients）、Recipe（id、name、baseServings、任意のminServings・maxServings、playbook、flavor、ingredients、bindings、exclusiveResources）、MealPlan（week、日付・slot・servings・順序付きrecipeとrole）、Kitchen（保有器具数）、Policy（待ち時間の余裕・週間方針）を定義する。入力のschemaVersion、材料のid/name/key/amount/unit、工程のid/action/instruction/take/uses/resources/dependsOnおよび§7.1の時間・確認・安全条件・明示した家電設定を検証する。最初のサンプルは2人分の「きゅうりの塩レモン和え」とする。
- [x] Step 3 — US1.1。tests/u1/schema.test.tsで入力型、重複キー、不正人数・時間・量・単位、無根拠wait・加熱完了条件と正常例を検証する。
- [x] Step 4 — US1.1・US3.1。src/compilerで全定義解決、フェーズ展開、1材料1回のtake、sauceの生成とuses検証、資源容量、工程依存と循環を検査し、食事の順序付きIRを生成する。CatalogのschemaVersion/catalogRevision/definitions、CompiledMealのmealId/date/slot/servings/dishes/steps/portions/kitchen/policyと開始時警告はC1による。材料だけを人数比で換算する。人数範囲の片端省略はその側にbaseServingsを使い、超過は警告。器具不足は開始不可。
- [x] Step 5 — US1.1・US3.1。tests/u1/compiler.test.tsで依存順序とID分離・重複・参照切れ・循環・容量超過・人数換算・人数警告と加熱時間の不変性を検査する。テーブルで異常入力を個別に検査する。
- [x] Step 6 — US1.1・US4.1。scriptsで全サンプルのファイル読取りとCLI検証・カタログ生成・コンパイル済み献立の差分をつなぐ。元分量・リビジョンを保持し、生成成功時に原子的に出力する。公開用許可一覧と実際の入力パスを照合する。tests/u1/cli.test.tsでCLIの成功と失敗、二度生成一致、未登録ファイル・シンボリックリンク、診断・出力への反映を確認する。
- [x] Step 7 — US3.1。src/appで実データを取り込む日本語の静的プレビューを作る。料理名・人数・器具・材料・工程内の分量・警告を見出しの下にまとめる。狭幅1列、広幅は行長を制限し、操作部を追加する場合はテスト識別子を付ける。アプリの静的出力だけを確認用サーバーで公開する。個人向けはループバックを既定とする。
- [x] Step 8 — US3.1・US4.1。tests/e2e/u1-preview.spec.tsで実ブラウザーによる初期HTMLの料理名・工程、2人と4人のCLIとの量・単位の一致、5人の警告、幅切替での折返し、外部通信0件、レシピ文字列の安全な表示を検査する。320/360/800 CSS pxで表示確認し、目視による改善も行う。人数別の試験用サンプルはビルド時に用意し、公開献立を増やさない。
- [x] Step 9 — US4.1。.github/workflowsでPRの定義差分・全定義検証、lint・型検査、全体の行80%以上、実ブラウザー、mainの同一リビジョンでの生成・静的ビルドを実行する。秘密情報のダミー値と想定外の入力・出力を検査する。成功時だけサンプルの成果物を保存する。公開先は設定しない。
- [x] Step 10 — US1.1・US3.1・US4.1。承認済みの全検証コマンドを実行し、実行結果、実ブラウザーで試した画面幅、未検証事項を記録する。

[機能仕様](../functional-design/functional-spec.md)・[端末表示](../nfr-design/performance-design.md)・[入力境界](../nfr-design/security-design.md)・[環境](../infrastructure-design/infrastructure-specification.md)・[契約](../../../inception/contract-design/contract-summary.md)・[実装単位](../../../inception/units-generation/unit-of-work.md)・[要件](../../../inception/requirements-analysis/requirements.md)。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "各層を実装した直後に、その層のテストを書いて実行する。",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Ordering**: 各層を実装した直後に、その層のテストを書いて実行する。\n- **Methodology evidence**: 開発手順の質問3で、実装した層ごとにテストを書く順序を選んだ。\n- 行カバレッジを80%以上に保ち、マージ前にCIを通す。"
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:ae6ea4c42b2ade8c54545b893ca08bb7831de5c32976cad6a72a4ec4187277c9",
  "contract_sha256": "sha256:c9e584ea6bd501340172621261af86e01b3f49ccbcd24d78de426b75fad39a5a"
}
```
