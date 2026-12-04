## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T01:38:19Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | src/scheduler/index.ts > selectNext の待ち時間内の active 開始判定 | 副菜の確認まで残り70秒、余裕10秒、主菜の監視加熱の見積10秒・タイマー600秒で、実際に豆腐の加熱開始が選ばれた。この時間の組み合わせは入力スキーマでも許される。設定済みの加熱タイマーが副菜の確認より先に終わらないと分かる段階で、調理者を両方の監視に振り向けてしまう。 | タイマー付きactiveが占める時間は見積とタイマーの長い方を下限にして余裕を加え、収まらない場合は待つ。あるいは矛盾するレシピを生成時に拒否し、古いスナップショットでも開始を防ぐ。この時間の組み合わせを回帰試験に加える。 | New |
| R-02 | Major | src/app/cooking-view.tsx > CookingView の「現在の操作」カード | 並行できる作業がない間、スケジューラーはblockedと開始済みの待ち工程IDを返す。画面はこのIDから待ち工程の開始指示を再び「現在の操作」の見出しに表示する。冷蔵庫に入れた副菜について「冷蔵庫に入れる」が再掲され、待つ理由がその下になる。 | blocked専用のカードで対象料理・待っている理由・確認予定を先に表示し、実施済みの開始指示を現在の操作から外す。並行できない時間帯をモバイル画面で確認する。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/u3/meal.test.ts tests/u3/scheduler.test.ts tests/u3/runtime.test.ts | PASS、18件 | U3の既存ケースは通過。 |
| npx playwright test tests/e2e/u3-multi-dish.spec.ts | PASS、1件 | Chromiumで複数品調理と中断復帰を確認。 |
| npm run validate、npm run compile、npm test、npm run build、npm run test:e2e | PASS、単体114件、行カバレッジ84.93%、ブラウザー17件 | 現在の献立と既存の単品経路で生成・ビルド・回帰試験に成功。 |
| U3 fixtureを使ったselectNextの追加実行 | 残り70秒で600秒の監視加熱をstartとして選択 | 開始前に判明している時間不足を検出できないことを再現。 |

### Summary

単品の復帰と通常の複数品調理は試験を通過した。監視加熱の予定時間と副菜の確認期限が両立する判定、および待機中に調理者が読むカードに修正が必要。
