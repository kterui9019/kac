## Summary

- Builds: 副菜を冷蔵庫で待つ間に、主菜の準備を一つずつ案内する。加熱中とタイマーの期限到達時は確認を優先する。
- Touches: 2品のサンプル献立、工程選択、器具の占有、端末保存、料理別の進捗と待ち理由の表示。
- Tests: 余裕込みで残り時間に収まる作業、器具の競合、期限超過、中断復帰、2品の完了を単体・実ブラウザーで検証する。

## 実装と検証

- [x] Step 1 — US3.1、US3.3。既存のVitest・Playwright設定と静的ファイル検査を確認し、実データの主菜・副菜献立を追加する。主菜は個別レシピで器具・設定・時間・仕上がりを明記する。副菜は既存の実測対応と安全な冷蔵待ちを使用する。既存の1品データで1品の経路も検証する。公開用サンプルの許可一覧を必要箇所だけ更新する。
- [x] Step 2 — US3.1。コンパイラーとプレビューで全料理の名前空間付き料理ID・工程ID・依存・器具容量・警告を確認する。単独でも不足する場合は料理・器具名と不足数を返す。tests/u3/meal.test.tsで複数品の依存、同名材料、人数変更、器具・家電設定、1品の互換性を検査する。
- [x] Step 3 — US3.3。既存のsrc/schedulerを複数品対応にする。保持器具は料理ごとの専有と実行中の共有の最大数から計算し、各料理の分を合算する。待ち中は器具を保持する。依存、最大1active、時間予算、相互に器具を待つ組合せを検査してから候補を安定した順序で選ぶ。案内に現在の工程、期限到達リスト、監視中の料理、次の操作または待ち理由、料理ごとの進捗を含める。tests/u3/scheduler.test.tsで残り70秒・余裕10秒、推定60/61秒と不明、複数待ち、同時期限、器具の交差要求を検証する。
- [x] Step 4 — US3.3・US3.4。src/runtimeで1品制限を外し、遷移ごとに案内と占有を再照合する。保存アダプターへ時計関数を渡し、書込みトランザクションが最新版を取得した直後に読み、同じ時刻で判定と記録を行う。C2の契約にこの変更を記載する。旧1品セッションは開始時データとイベントを維持する。監視中の加熱と別料理の期限・保留が重なっても現物確認は可能にする。tests/u3/runtime.test.tsで無効遷移、同じ版でもロック待ち中の期限到達、訂正と占有の整合、再読込を検証する。
- [x] Step 5 — US3.1・US3.3・US3.4。全料理のプレビューから1つのセッションを開始する。重要な警告、現在の1操作、料理別の進捗とタイマー、次にできる操作・待ち理由を表示する。個別材料・実測量・投入履歴の参照に料理IDを含める。監視中の料理と期限に達した料理が異なる場合は両方を表示する。
- [x] Step 6 — US3.3・US3.4。tests/e2e/u3-multi-dish.spec.tsで、主菜と副菜の表示、冷蔵待ち中の短い作業、期限前後の確認、加熱中の中断・再開、2品の完了を実Chromeで通す。料理の切替や画面幅の変更後も分量・操作・期限が保持されることを確認する。
- [x] Step 7 — US4.1。1品の実測・保存エラー・訂正経路も含め、全テスト、静的ビルド、配布物検査を実行する。実際に検証した画面・残る制限・設計判断を記録する。[機能仕様](../functional-design/functional-spec.md)・[品質設計](../nfr-design/security-design.md)・[CI検証](../infrastructure-design/cicd-pipeline.md)

## 実装判断と検証結果

- 複数品のサンプルには中火で焼く木綿豆腐と、冷蔵庫で味をなじませるきゅうりを使った。豆腐の塩とごま油は個別に投入を記録する。専用家電の型番別設定と実際の仕上がりの検証は今後のレシピレビューで扱う。
- 並行作業では手を動かし始める時点を記録する。作業中に別のタイマーが鳴った場合は、元の料理の器具と加熱タイマーを保持する。安全に手を離せることを確認した調理者は、待機していた料理の仕上がりを先に記録できる。
- 2026-12-04にローカルのChromeで、通常入口の2品調理と既存1品経路を検証した。320・360・800pxで分量が読め、並行作業の開始ボタンが画面内に収まった。調理中断・再読込・期限到達から再開し、両料理の完了を確認した。画面記録は `tests/e2e/u3-multi-dish.spec.ts` が `test-results/` に出力する。
- YAML検証、生成、型検査、lint、114件のユニット・結合テスト（全体行カバレッジ84.93%）、17件のブラウザーテスト、静的ビルドと配布物検査が成功した。実機調理とスマートフォン実機の画面ロック時の挙動は未検証。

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
