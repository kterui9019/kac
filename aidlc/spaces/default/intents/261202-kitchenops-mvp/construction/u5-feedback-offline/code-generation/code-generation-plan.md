## Summary

- Builds: 調理後の任意の振り返りとJSON・Markdown出力、オフラインでの中断復帰、調理中の画面ロック防止
- Touches: 調理ランタイム・IndexedDB、終了画面、PWAの静的ビルドとCI、README・AGENTS.md
- Tests: 保存・出力・PWA・画面ロックを各5〜8件、モバイルE2Eを3件以上、全受け入れ条件を再検証

## 実装手順

[機能設計](../functional-design/functional-spec.md)のUS3.4・US3.5・US4.1を[要件](../../../inception/requirements-analysis/requirements.md)・[実装単位](../../../inception/units-generation/unit-of-work.md)・[C5](../../../inception/contract-design/contract-summary.md)に沿って実装する。[性能設計](../nfr-design/performance-design.md)・[保護設計](../nfr-design/security-design.md)・[静的配布](../infrastructure-design/infrastructure-specification.md)を採用する。

- [x] Step 1 (US3.4・US3.5・US4.1) 既存のテストランナー・静的出力・E2E用配信の入口を確認し、tests/u5とE2Eの単位指定コマンドを用意する。Vitestの行80%とPlaywrightの実ブラウザー実行を維持する。
- [x] Step 2 (US3.5) C5 FeedbackのschemaVersion・catalogRevision・sessionId・recipeId・dishId・任意のstepId、taste、ease、categories、noteを定義。完了セッションから元のレシピとIDを特定する純粋関数を実装し、選択した工程の所属・カテゴリ・終了状態を検証。対象料理に工程なしの評価も受け取る。JSON・Markdownは保存した同一値を整形する。
- [x] Step 3 (US3.5) tests/u5/feedback.test.tsで工程あり／なし、別料理の工程拒否、旧リビジョン、自由記述の改行と記号、両形式を検証する。
- [x] Step 4 (US3.5) 既存IDBアダプターにrecordFeedback・保存済み評価の読出しを実装。終了済みのsessionIdを入口に、expectedVersion確認、版とイベントの整合、書き込みを1トランザクションにする。旧セッションに任意フィールドがなくても読み出せるようにする。二重保存・古いタブでの上書きを防ぐ。
- [x] Step 5 (US3.5) tests/u5/feedback-storage.test.tsで終了・旧形式・失敗・競合・再読込・別の食事開始後の読出しを確認する。
- [x] Step 6 (US3.4・US4.1) マニフェスト、ホーム画面アイコン、Service Workerとビルドからのプレキャッシュ生成を静的出力へ組み込む。資産の内容で世代を分け、許可した同一オリジンのGETのみを扱う。全資産の取得とワーカーの有効化後に準備完了を表示し、取得失敗・更新待ちでは既存の完全な世代を維持。localhost／HTTPSで動作させる。現行配布サーバーのMIMEと資産検査を更新する。
- [x] Step 7 (US3.4・US4.1) tests/u5/pwa.test.tsで必要なルートやハッシュ付き依存、キャッシュ名、無関係な資産の除外、取得失敗時に古い世代を残す境界を試験する。公開用許可リストと個人記録の分離を確認する。
- [x] Step 8 (US3.4) Wake Lockを可視の調理中だけ要求するアダプターを作り、復帰時に状態を再評価する。中断・完了・離脱・要求の遅延解決にも解放を適用。タイマーの絶対期限は端末の保存済み状態を使う。
- [x] Step 9 (US3.4) tests/u5/wake-lock.test.tsで未対応・拒否・解放・復帰・離脱した後の遅延応答を確認する。
- [x] Step 10 (US3.4・US3.5) 週間→調理完了→任意評価・スキップを既存画面につなぐ。料理・任意の工程選択、味・作りやすさ・問題分類・メモ・保存・再試行・JSON／Markdownを配置する。保存中・成功・失敗を伝え、終了画面の再読み込みで同じセッションと評価を取り出す。長文折返し、読み上げラベルと44px操作域を確保する。
- [x] Step 11 (US3.4・US3.5・US4.1) tests/e2e/u5-finish-offline.spec.tsで週→2品調理→中断→オフライン再読込→期限超過と現物確認→完了→評価／スキップ→両形式を検証。320px・768pxを往復しスクリーンショットを確認。旧カタログの開始後、新カタログで同じオリジン・ブラウザープロファイルのセッションを開き、古い分量・工程名・元期限・元revisionを復元する。別ケースで新しい必須資産を1つ取得失敗にし、オフライン再読込でも旧版が利用できることを確認する。
- [x] Step 12 (US4.1) 実際のproduction出力で検証し、PR・mainのCIと配布チェックを更新。README・AGENTS.mdにスマホ上の安全な接続と初回準備、ローカル起動・全検査・YAML追加・買い物リスト取得方法、配布先未設定時の運用、実機・通知等の制限を記す。DESIGN.mdの全受け入れ基準と検証結果を突合し、未確認事項を記録する。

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

