## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-03T02:56:48Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/user-stories/stories.md > AC1.1.3 | FR1.3が求める「完了条件のない待ち」と「タイマーのない確認期限」の拒否を判定できない。根拠と期限がある待ちは、何を確認して終えるかが空でもこの条件を通り得る。 | 他の項目を正しく設定した上で、待ち時間の欠落、待ちの完了条件の欠落、確認期限に対応するタイマーの欠落を個別に試し、それぞれ検証が失敗することを明記する。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/user-stories/stories.md > AC3.3.1・AC3.3.4 | FR4.1は調理者が同時に行う作業を1件までとしている。現在の条件は待ちの間に最初の作業を開始できることしか試さず、その作業中に別の手作業を開始できてしまう場合を見逃す。 | 安全な待ちの間に、時間・器具・依存関係を満たす手作業を2件用意する。1件目の実行中は2件目を開始できず、1件目の完了後に残り時間で再判定することを確認する。 | New |
| R-03 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/user-stories/stories.md > AC1.1.1・AC3.2.1 | AC1.1.1が確認する工程IDの一意性は料理内に限られる。FR2.1は食事全体での一意性を求めており、主菜と副菜で同じIDが生成されても、1品の試験では履歴の取り違えを検出できない。 | 同じ共通手順を使う2品を同じ食事に入れ、展開後の全工程IDに重複がなく、片方の投入完了がその料理の履歴だけに記録されることを確認する。 | New |
| R-04 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/user-stories/stories.md > AC3.2.1・AC3.3.3 | FR6.1は加熱・期限の警告を操作カードより先に文字で示すよう求める。現状はスケジューラーが確認を選び、警告文がどこかに表示されれば合格できる。また、料理別進捗を調理中に参照できる条件もない。 | 加熱警告と期限超過をそれぞれ発生させ、操作カードより先に警告文を読めることを試す。主菜・副菜の進捗、タイマー、次の操作、履歴を調理中に参照できることも明記する。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/inception/user-stories/stories.md > AC2.2.1～AC2.2.3 | FR3.2に対して、人数変更時の出力一致と空期間は確認できるが、食事を含む別の期間に変更したときにコピーやファイルに前の材料が残る場合を検出できない。 | 異なる材料を含む2日分を用意し、対象を1日に絞った後に一覧・コピー・JSON・Markdownの材料と分量が一致することを確認する。 | New |

### Summary

複数品を調理する際の工程の識別、同時に開始できる手作業の上限、警告の表示順について、要件どおりの挙動を今の受け入れ条件では判定できない。作者が待ち時間や確認条件を記入し忘れた場合も、調理前に検出できる試験例が必要である。
