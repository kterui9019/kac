## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T01:44:11Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | src/scheduler/index.ts > selectNext の待ち時間内の active 開始判定 | 副菜の確認まで残り70秒、余裕10秒、主菜の監視加熱の見積10秒・タイマー600秒で、実際に豆腐の加熱開始が選ばれた。この時間の組み合わせは入力スキーマでも許される。設定済みの加熱タイマーが副菜の確認より先に終わらないと分かる段階で、調理者を両方の監視に振り向けてしまう。 | タイマー付きactiveが占める時間は見積とタイマーの長い方を下限にして余裕を加え、収まらない場合は待つ。あるいは矛盾するレシピを生成時に拒否し、古いスナップショットでも開始を防ぐ。この時間の組み合わせを回帰試験に加える。 | Resolved (reviewer) |
| R-02 | Major | src/app/cooking-view.tsx > CookingView の「現在の操作」カード | 並行できる作業がない間、スケジューラーはblockedと開始済みの待ち工程IDを返す。画面はこのIDから待ち工程の開始指示を再び「現在の操作」の見出しに表示する。冷蔵庫に入れた副菜について「冷蔵庫に入れる」が再掲され、待つ理由がその下になる。 | blocked専用のカードで対象料理・待っている理由・確認予定を先に表示し、実施済みの開始指示を現在の操作から外す。並行できない時間帯をモバイル画面で確認する。 | Resolved (reviewer) |

> R-01 Reviewer note: 副菜の残り70秒、余裕10秒の場合、見積もり10秒でも監視タイマー600秒の主菜は開始できない。スケジューラーと投入訂正時の再開判定が共通の時間計算を使い、ちょうど収まるケースも試験で確認した。

> R-02 Reviewer note: 320px幅のブラウザーで、冷蔵中に次の工程が収まらない場合は対象料理、待つ理由、確認予定と残り時間を表示した。冷蔵を始める指示が繰り返されず、期限到達後は仕上がり確認に切り替わった。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/u3/meal.test.ts tests/u3/scheduler.test.ts tests/u3/runtime.test.ts | PASS、25件 | 複数品のコンパイル、器具競合、監視時間の境界、状態遷移を確認。 |
| npx playwright test tests/e2e/u3-multi-dish.spec.ts | PASS、2件 | ブラウザーで複数品の調理と中断復帰、待機表示を確認。 |
| npm run validate → npm run compile → npm test → npm run build → npm run test:e2e | PASS、終了コード0 | 2品を検証してカタログを生成。単体・統合試験121件、行カバレッジ84.96%、静的ビルド成功、E2E全18件成功。 |

### Summary

副菜の確認期限を守れる工程だけが提示され、待機中はいつ何を確認すればよいかを画面で把握できる。前回の指摘2件の修正を確認した。
