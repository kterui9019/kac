## Summary

- Builds: きゅうりの実測重量で調味料を計算し、投入の記録・タイマーを中断後も引き継ぐ1品の調理画面。
- Touches: レシピ定義・コンパイラー、調理状態と端末保存、プレビューと調理カード、単体・ブラウザー試験。
- Tests: 305gのきゅうりにレモン5g・塩2.5g、保存復帰、時間到達、別タブとの競合を確認。

## 実装と検証

- [x] Step 1 — US3.2、US3.4。既存のVitest・Playwrightと静的出力用の試験サーバーを確認し、カバレッジ対象に実行管理とスケジューラーを含める。
- [x] Step 2 — US3.1・US3.2。Recipeの任意項目weightAdjustmentにsourceIngredientIdとscaledIngredientIdsを定義し、YAMLから開始時の料理までIDを解決する。サンプルにきゅうりを指定し、安全と明示できる冷蔵待ちを追加する。食材の重さと調味料の比だけを連動させる。加熱条件・容量・予定量を保持する。スキーマ・計算の正常・異常・旧形式をtests/u2/weight.test.tsで試す。
- [x] Step 3 — US3.2・US3.4。src/runtimeにセッションID、schemaVersion、整数version、開始時の献立、工程状態、絶対期限、保留、確定量・実測区分、確認イベントを定義。時計引数を使う遷移とsrc/schedulerの純粋な次工程選択で開始・完了・待ち・中断・再開・訂正を実装する。tests/u2/runtime.test.tsとtests/u2/scheduler.test.tsで連打、実測変更の締切、不正依存、期限前・到達・超過、訂正後の保留を検証する。
- [x] Step 4 — US2.1・US3.4。IndexedDBにセッションと未完了を指すキーを保存し、同じトランザクションで版照合・確定する。結果不明・競合時は再読込まで操作を止める。タブ間で更新を通知する。実ブラウザーの保存テストをtests/e2e/u2-storage.spec.tsに追加し、同時開始・古い版・再読込・保存失敗を検証する。
- [x] Step 5 — US3.1・US3.2・US3.4。プレビューから調理を開始・再開する。料理名・分量・設定・確認条件・履歴・訂正・期限を1品の画面に表示する。最初の調味料確定前まで実測修正への入口を保つ。確定後は分量を保持し、現物確認を求める。Wake Lockを利用可能時に取得・解放し、失敗しても継続可能にする。
- [x] Step 6 — US3.2・US3.4。tests/e2e/u2-cooking.spec.tsで305gを入力、5g・2.5gを表示、投入、現物確認、中断・再開、完了を検査する。タイマー・実測量・開始時のリビジョンの復元、幅切替、外部通信0件を確認する。実画面を目視して必要なら改善する。
- [x] Step 7 — US4.1。既存サンプルとテストを含む全検証・静的配布物の検査を実行し、結果と判断を記録する。[機能仕様](../functional-design/functional-spec.md)・[環境](../infrastructure-design/infrastructure-specification.md)・[実測例](../../../inception/requirements-analysis/cooking-weight.md)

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
