## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-03T00:42:36Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/ideation/rough-mockups/wireframes.md > 買い物リスト | 週間献立から直接開くと人数は「確認」するだけで、買い物をする人が2人分から4人分へ変更する操作が見当たらない。人数を変更できる調理前画面は別の導線にある。 | 買い物リスト上に人数変更の操作を示し、2人から4人に変えたときに一覧・コピー・出力の分量が連動することを記す。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/ideation/rough-mockups/wireframes.md > 調理「中断・復帰」 | 「容器と履歴を見て確認する」までは示されているが、確認しても投入済みか判断できない場合、次にどのカードや操作が出るか分からない。再投入を避けられるかをこの分岐で検証できない。 | 投入済み・未投入を確認できた場合の復帰先と、判断がつかない間に表示する案内を示す。判断を保留した状態で同じ材料の投入を促さないことを明記する。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/ideation/rough-mockups/wireframes.md > 完了・振り返り | 入力後の操作にはファイル出力と「献立に戻る」があり、評価やメモが端末に保存されるタイミングを利用者が判別できない。 | 自動保存なら保存済みの表示を、手動保存なら保存操作と完了表示を画面案に加える。 | New |

### Summary

週間献立から複数品の調理と振り返りまでをたどれ、端末を開閉しても同じ作業を続けられる。次の設計で優先して明示したいのは、買い物人数の変更と、投入状態を確認しきれないときの復帰先である。
