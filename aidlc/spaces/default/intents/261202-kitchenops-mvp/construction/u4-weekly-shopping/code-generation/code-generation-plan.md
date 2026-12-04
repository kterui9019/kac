## Summary

- Builds: 主菜・副菜を含む7日分の夕食、食事別人数の変更、期間別の買い物リストとJSON・Markdown出力
- Touches: data/、src/shopping/、src/app/、scripts/、tests/、GitHub Actions
- Tests: 週選択・集計・出力・CLIの単体／結合を各5〜8件、モバイルE2Eを3件以上、既存の複数品調理を回帰検証

## 実装手順

[機能設計](../functional-design/functional-spec.md)、[C1・C4・C6](../../../inception/contract-design/contract-summary.md)、[担当](../../../inception/units-generation/unit-of-work.md)、[要件](../../../inception/requirements-analysis/requirements.md)、[性能](../nfr-design/performance-design.md)・[保護](../nfr-design/security-design.md)・[ビルド環境](../infrastructure-design/infrastructure-specification.md)を使用する。

- [x] Step 1 (US1.1・US2.1・US4.1) 現行の静的アプリとCLIを土台にsrc/shoppingとtests/u4を設ける。生成カタログのリビジョンと元のレシピを入力にし、買い物からのIndexedDB更新経路を設けない。
- [x] Step 2 (US1.1・US4.1) 既存Vitest・Playwrightのテスト収集、カバレッジ対象・80%ゲート、ファイル指定実行を確認する。単位別コマンドをunit-test-instructions.mdに記録。
- [x] Step 3 (US1.1・US2.1・US2.2) data/meal-plansの週を7日・各日主菜＋副菜に完成させる。playbooksにsteamとsimmer、recipes・flavorsに明示的な組み合わせを追加し、既存assembleまたはpan-fry等を複数料理で使う。少なくとも1品で家電の型番・メーカーの手順を照合し、器具資源・配合・加熱設定・完了確認をYAMLへ記録。0.8%の目安と調味料の食塩相当量の根拠を記録する。測れない食塩相当量を確定扱いにしない。
- [x] Step 4 (US1.1・US2.1・US2.2) tests/u4/weekly.test.tsで7日、役割、再利用、4プレイブック、家電設定、2→4人と時間不変、切り替え境界を検証。既存1品テストの専用fixtureと7日サンプルの入口を区別し、U1〜U3の実証シナリオも引き続き通す。
- [x] Step 5 (US4.1・US1.1) src/shoppingにC4のshopping(catalog,range,servingsByMeal)と2種類の整形関数を実装。ShoppingListのschemaVersion、catalogRevision、from、through、mealsのmealId・servings、itemsのkey・name・unit・amountを契約通りに出力する。既存C1の人数換算・原分量を利用し、十進量と人数比を正確に合計して最後に表示用の数値に変換する。1回だけ集計、完全一致名または明示キー＋単位、安定順、空結果・無効入力の扱いを共通化。
- [x] Step 6 (US4.1) tests/u4/shopping.test.tsとtests/u4/format.test.tsで週範囲、空・不正日、食数、Flavorの二重計上、異単位・同じキーの異名、小数、出力の可読性・安定性と7食1秒以内を検証する。
- [x] Step 7 (US4.1・US2.1) scripts/catalog.tsから共有C4を呼ぶ。全データを検査し、同じSHAのサンプルだけでカタログと週別shopping.json・shopping.mdを生成する。期間と食事別人数を指定したローカル出力を可能にする。公開サンプルへの混入は入力パスに加え許可済みの食事の識別子も検査し、失敗時には部分生成物を配布しない。
- [x] Step 8 (US4.1) tests/u4/cli.test.tsでUIと同じ入力からのバイト比較、2回の再生成、無効入力、リビジョン、同週の別食事／固有材料を追加したfixtureで公開カタログ・両リストへの混入防止を検証する。
- [x] Step 9 (US1.1・US3.1・US4.1) src/appに週間・当日の夕食、食事別人数、プレビュー、再開、日付範囲と買い物行、コピー／JSON／Markdownを実装。端末ローカルの日付、サンプル外・未登録表示、調理中の実測値と予定量の分離、コピー拒否時の代替手段を含める。44pxの操作領域、ラベル、日付と人数の維持、テスト用の識別子を追加。
- [x] Step 10 (US1.1・US3.1・US4.1) tests/e2e/u4-weekly-shopping.spec.tsで320pxと768pxの間を変更し、7食閲覧、2→4人、CLIと同一の取得内容、コピー失敗、別日閲覧後の調理再開、読み込み済み画面のオフライン操作を実ブラウザーで検証。週の一覧から複数品調理まで通す。
- [x] Step 11 (US2.1・US4.1) scripts/verify-export.tsと既存のCIで許可パスと全ファイルのrevision、署名用テスト文字列の漏出を検査する。検証済み成果物だけをmainの既存ビルドに含める。validate、compile、lint、typecheck、全テスト、E2E、静的ビルドを実行。
- [x] Step 12 (US1.1・US4.1) 指定のREADME・AGENTSへ週のYAML追加方法、実測と予定量、買い物リストのCLI・ファイル取得例を反映する。コード概要・検証結果・設計判断・変更ファイルを記録する。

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

