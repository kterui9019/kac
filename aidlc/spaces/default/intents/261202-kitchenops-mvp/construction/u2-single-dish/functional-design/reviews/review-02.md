## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T23:57:13Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 実測と投入・作者による指定 | コンパイル済み献立で、きゅうりに連動する調味料と固定量の調味料を識別する方法がない。C1の材料にはID・分量・単位があるが、その対応関係は含まれない。別の味付けを追加した際、どの量を変えるか判断できない。 | 作者の指定をレシピから開始時の料理まで渡す項目を決め、同じ料理内の調整元と調整対象をIDで結ぶ。対応関係を持たない既存料理の挙動も記す。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 実測と投入・重さの確定 | C2の操作で入力できるのは工程と確認文で、どの材料に305gを指定したか、予定量を採用したかを表す入力がない。複数タブから重量変更と最初の調味料投入が競合した場合に、どの量で確定するかを画面と保存側で共有できない。 | 重量確定操作の入力、保存する材料別の確定量と由来、変更を締め切る時点を定義する。重量更新と投入が同じ版を指定した場合の結果を示す。 | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 記録の訂正と障害 | 調味料を入れる前に「投入済み」を誤タップし、次の操作を表示してから「未投入」に訂正した場合、保留後にどの操作で元の工程・後続工程をどの状態に戻すかが定義されていない。AC3.4.2が求める現物確認後の再開をたどれない。 | 後続工程が未着手・着手済みの場合それぞれについて、未投入・投入済み・不明の確認後の状態、保留解除条件、表示する次の操作を記し、二重投入が起きない例を示す。 | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/frontend-components.md > 計量カードの数値入力 | 機能仕様は最初の連動調味料を投入するまで重量を修正できる。画面仕様には元の計量カードを完了した後で入力欄を開く入口が書かれていない。 | 投入確定前の調味料カードに「食材の重さを修正」を表示し、元の工程を再実行せず重さだけを更新する操作を示す。 | New |

> R-01 Reviewer note: 調整元と対象を料理内の材料IDで指定し、開始時の献立に複製する。指定のないレシピは予定量を使う。

> R-02 Reviewer note: 実測・予定量の区分と期待する版が入力に含まれる。投入が先なら量を固定し、重量変更が先なら新しい分量で現物を確認する。

> R-03 Reviewer note: 後続未着手なら現物確認後に対象カードへ戻る。着手済みなら後続の時計を保って保留し、現物確認を経て再開する。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability | PASS、指摘0件 | 受け入れ条件の欠落、無効な参照先、孤立した項目は検出されなかった。 |
| 競合・訂正の手順を照合 | 重量変更と投入の両順序、後続着手の有無による分岐を確認 | 先に確定した分量と記録を保持して次の案内を決められる。 |

### Summary

実測値を保存する境界と訂正後の再開条件が定まり、実装に進める。計量カードを離れた後に重量を直す入口を画面に補うと、その操作も実装時に検証できる。
