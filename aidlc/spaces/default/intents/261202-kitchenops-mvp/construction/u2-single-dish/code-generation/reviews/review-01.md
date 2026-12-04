## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T01:02:28Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Critical | src/runtime/controller.ts > CookingController.act の sequence 不一致時の分岐 | レモンを実際に入れて確定を押し、保存中に画面がフォーカスを取り戻して再読込が始まると、その後に返った保存失敗を捨てる。投入操作と再読込を重ねて保存失敗を返す独立試験で、同じ投入カードが操作可能に戻り、エラーは空だった。調理者が二度入れるおそれがある。 | 読取の世代と投入書込みの完了を区別する。書込み中は他の再読込で操作を解放せず、失敗または結果不明なら最新記録の読取後も現物確認を要求する。フォーカス復帰および別タブの通知と保存失敗が重なるケースを試験する。 | New |
| R-02 | Major | src/app/cooking-view.tsx > 履歴の canCorrect | 「投入したか不明」から「投入済みを確認」を押した記録を訂正できない。現物が未投入と分かっても、保留イベントを訂正対象から除外し、確定を記録した訂正イベントにもボタンが付かない。実測量を確定したレモン果汁の工程で再現した。 | 保留からの現物確認で確定した投入も履歴から選べるようにし、元の記録を残して訂正する。後続未着手と開始済みの双方について試験する。 | New |
| R-03 | Minor | src/app/cooking-view.tsx > 実測と投入の表示 | 実測に合わせた調味料の量は出るが、食塩相当量が不明な調味料を使う場合に、機能仕様で定めた塩分の未確認表示をする箇所がない。 | 根拠のない味付けでは塩分が未確認であると表示し、適用条件と正常例を画面試験に加える。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/u2/weight.test.ts tests/u2/runtime.test.ts tests/u2/scheduler.test.ts | PASS、23件 | 実測・遷移・期限の既存試験が成功した。 |
| npx playwright test tests/e2e/u2-storage.spec.ts tests/e2e/u2-cooking.spec.ts | PASS、7件 | Chromeで305gの計量、5gと2.5gの復元、別タブの反映、冷蔵待ちの中断復帰を確認した。 |
| npm run validate && npm run compile && npm test && npm run build && npm run test:e2e | 終了コード0 | 定義検証・生成、単体と統合90件、行84.15%、静的ビルド、Chrome 13件が成功した。 |
| controllerの書込みと再読込の独立照合・訂正後の画面描画 | 競合後のエラー空、操作可能。保留後の投入確定に訂正ボタンなし | 上記2件を通常のセッションから再現した。 |

### Summary

実測とタイマーの通常経路は動作した。保存失敗と画面復帰が重なると同じ材料の投入指示が再び有効になり、現物確認を経ずに二重投入し得るため修正が必要である。
