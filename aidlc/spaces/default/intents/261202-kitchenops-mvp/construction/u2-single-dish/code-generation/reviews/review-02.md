## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T01:07:59Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | src/runtime/controller.ts > CookingController.act の sequence 不一致時の分岐 | レモンを実際に入れて確定を押し、保存中に画面がフォーカスを取り戻して再読込が始まると、その後に返った保存失敗を捨てる。投入操作と再読込を重ねて保存失敗を返す独立試験で、同じ投入カードが操作可能に戻り、エラーは空だった。調理者が二度入れるおそれがある。 | 読取の世代と投入書込みの完了を区別する。書込み中は他の再読込で操作を解放せず、失敗または結果不明なら最新記録の読取後も現物確認を要求する。フォーカス復帰および別タブの通知と保存失敗が重なるケースを試験する。 | Resolved (reviewer) |
| R-02 | Major | src/app/cooking-view.tsx > 履歴の canCorrect | 「投入したか不明」から「投入済みを確認」を押した記録を訂正できない。現物が未投入と分かっても、保留イベントを訂正対象から除外し、確定を記録した訂正イベントにもボタンが付かない。実測量を確定したレモン果汁の工程で再現した。 | 保留からの現物確認で確定した投入も履歴から選べるようにし、元の記録を残して訂正する。後続未着手と開始済みの双方について試験する。 | Resolved (reviewer) |
| R-03 | Minor | src/app/cooking-view.tsx > 実測と投入の表示 | 実測に合わせた調味料の量は出るが、食塩相当量が不明な調味料を使う場合に、機能仕様で定めた塩分の未確認表示をする箇所がない。 | 根拠のない味付けでは塩分が未確認であると表示し、適用条件と正常例を画面試験に加える。 | Resolved (reviewer) |
| R-04 | Critical | src/runtime/controller.ts > CookingController の初期状態・reload、src/app/cooking-shell.tsx > 初回読込 | 保存に失敗したときの現物確認は画面のメモリにだけ残る。実Chromeでレモンの投入確定時の書込みを中断し、警告とボタン無効を確認した。そのままページを再読込すると警告が0件になり、「レモン果汁をボウルに入れる」と有効な投入ボタンが復活した。実際に入れた人に二重投入を促している。 | 再読込時にも投入が確定済みか判別できない工程は現物確認を先に表示する。例えば再開時の未確定の投入カードを確認画面から始める。保存失敗後に再読込し、量を確かめるまで投入を促さず、投入済み・未投入のどちらでも安全に復帰できることをブラウザーで検査する。 | New |

> R-01 Reviewer note: 同じ画面でのフォーカス復帰と別タブ通知は保存を待つ。保存失敗後の投入ボタンが現物確認まで無効のままになることをChromeで再確認した。

> R-02 Reviewer note: 保留から投入済みを確認したイベントを履歴から選び、未投入に訂正してレモンの操作へ戻るChrome試験が成功した。後続開始後は保留を維持する。

> R-03 Reviewer note: 調味料の計量カードに「食塩相当量は未確認です。」と表示される。レモン果汁4gの実画面でも確認した。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/u2/weight.test.ts tests/u2/runtime.test.ts tests/u2/scheduler.test.ts | 25件成功 | 実測、待ち期限、投入訂正の状態遷移を確認。 |
| npx playwright test tests/e2e/u2-storage.spec.ts tests/e2e/u2-cooking.spec.ts | 8件成功 | 画面を保持した場合の失敗処理、訂正、実測と期限の復元を確認。 |
| npm run validate && npm run compile && npm test && npm run build && npm run test:e2e | 終了0、単体・統合95件、行84.54%、Chrome 14件 | データ検証と静的生成を含む全試験が成功した。 |
| 独立Chrome試験 | 保存失敗直後は無効、ページ再読込後に同じ投入操作が有効、調理画面の警告0件 | ブラウザーの再読込はフォーカス復帰と異なり、現物確認待ちの情報を失う。 |

### Summary

前回の3件は修正済み。ページ再読込を伴う保存失敗からの復帰に、二重投入を防ぐ現物確認が必要である。
