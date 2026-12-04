## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-03T08:21:16Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/refined-mockups/mockups.md > 調理中・期限超過時のカード例 | 副菜の確認期限を過ぎた例で、［副菜の状態を確認］と主菜の［投入済み・次へ］が同時に押せるように見える。主菜が未着手か進行中かも読み取れず、期限確認を優先するAC3.3.3を画面例から検証できない。 | 主菜が未着手の例では、副菜の現物確認が済むまで主菜を開始できない表示を描く。主菜を監視中の例では、安全に手を止める案内と、その後に選べる確認操作を示す。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/refined-mockups/mockups.md > 週間献立・調理前 | 別の日を閲覧しても保存中の調理を保持するとあるが、その日の［調理開始］を押した結果が決まっていない。元の料理に投入履歴や稼働中のタイマーがあると、どの食事に戻れるかが実装によって変わる（AC2.1.2、AC3.4.1）。 | 保存中の調理がある場合の開始操作と遷移先を決める。例えば、新規開始を無効にし、元の食事の日付・料理名と［調理を再開］をその場に示す。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/refined-mockups/mockups.md > 週間献立 | 週全体が空の場合は記載されているが、今週のほかの日に献立があり、今日だけ未登録の場合の表示が抜けている（AC2.1.2）。 | 今日の欄に「今日の献立はありません」と出し、ほかの日の［献立を確認］を使える例を加える。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/refined-mockups/mockups.md > 調理前 | 器具不足の例はあるが、人数変更でレシピの対応人数を超えた場合の警告が示されていない（AC3.1.1）。 | 対応人数を超えた料理名、選択人数、対応人数を人数欄の近くに表示し、人数を戻すと警告が消える例を加える。 | New |

### Summary

5画面の主な操作と、投入を保留してから復帰する手順は実装に使える。期限超過時に押せる操作と、別の食事を開始するときの保存済み調理の扱いを明示すると、調理中の取り違えを防げる。
