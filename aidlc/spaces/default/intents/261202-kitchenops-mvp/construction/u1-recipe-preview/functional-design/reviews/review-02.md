## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T11:45:39Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/functional-design/functional-spec.md > 手順2、3・先行工程 | 手順3で作る依存は直前の工程への辺だけなので、その方法で作ったグラフには循環も存在しない先行工程も生じない。AC1.1.2 が求める循環入力がどこから入り、どの時点で拒否されるか追えない。 | 入力で依存を表す箇所と、展開した工程IDへの解決方法を示す。順序から得る辺と合わせて検査する段階を定め、相互依存する2工程の入力と診断例を加える。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/functional-design/functional-spec.md > 手順2・味付けの展開 | AC1.1.3 は味付けの不整合を単独で拒否する。手順2には材料の重複・未使用や混合前の参照はあるが、味付けと料理のフェーズ・割り当てをどう照合すれば不整合になるかが示されていない。 | 味付けをどのフェーズに何回割り当てられるかなど、作者が満たす条件を定義し、有効な料理と、味付けの対応だけを崩して失敗する料理の例を示す。 | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/functional-design/functional-spec.md > 手順4・人数換算 | C1 は開始時警告を含む食事を U1 から返し、AC3.1.1 は対応人数超過の警告を要求する。設計には材料の換算と器具個数の検査があるが、料理の対応人数を示す値や、同じ器具数のまま対応人数だけを超えたときの判定がない。U4 が人数を変更しても何を表示すべきか決められない。 | 対応人数の根拠をどの定義に持つかを定め、上限ちょうど・超過・根拠未設定の扱いと、対象料理および理由を C1 の警告として渡す例を追加する。 | Resolved (reviewer) |
| R-04 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/functional-design/functional-spec.md > 編集時と開始前の境界・対応人数 | 範囲外では一律に開始を禁止する設計になった。AC3.1.1 と C1 は人数超過で警告を返し、解消不能な器具不足で開始を防ぐ仕様である。器具が足りる5人分でも開始できなくなる。 | 人数警告のみの場合の開始可否を AC3.1.1 と揃え、U4 が警告と開始禁止を判別できるようにする。人数だけで禁止するならその条件を受入基準と C1 に明記する。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/functional-design/functional-spec.md > 編集時と開始前の境界・対応人数 | minServings と maxServings の両方を省略した場合は規定されているが、片方だけを指定した料理を受理するか判断できない。 | 二つを組で必須にするか、省略した側の既定値を定義し、片側だけ指定した入力の期待結果を示す。 | New |

> R-01 Reviewer note: 展開後に同じ料理内の dependsOn を解決する。A→B の順で A が B を要求する例では循環が生じ、料理と工程を示して生成が失敗する。

> R-02 Reviewer note: 味付け付き料理には展開フェーズがちょうど1つ必要になった。有効な副菜からこのフェーズだけを外した場合も入力エラーと判定できる。

> R-03 Reviewer note: 料理別の対応範囲と省略時の基準人数が定義された。2〜4人の副菜は4人なら範囲内、5人なら料理・指定人数・範囲を含む警告を返す。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability | PASS、findings_count 0 | 割当10基準の欠落、孤立項目、不正な参照先はいずれも0件。 |

### Summary

依存の循環、味付けの割り当て違反、人数超過の警告は、入力から結果まで追跡できる。U4で開始操作を接続する際に影響するのは、人数警告だけで開始を禁止するかという判断である。
