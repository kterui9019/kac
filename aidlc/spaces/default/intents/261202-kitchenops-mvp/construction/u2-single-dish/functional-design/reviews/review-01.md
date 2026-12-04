## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T23:56:03Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 実測と投入・作者による指定 | コンパイル済み献立で、きゅうりに連動する調味料と固定量の調味料を識別する方法がない。C1の材料にはID・分量・単位があるが、その対応関係は含まれない。別の味付けを追加した際、どの量を変えるか判断できない。 | 作者の指定をレシピから開始時の料理まで渡す項目を決め、同じ料理内の調整元と調整対象をIDで結ぶ。対応関係を持たない既存料理の挙動も記す。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 実測と投入・重さの確定 | C2の操作で入力できるのは工程と確認文で、どの材料に305gを指定したか、予定量を採用したかを表す入力がない。複数タブから重量変更と最初の調味料投入が競合した場合に、どの量で確定するかを画面と保存側で共有できない。 | 重量確定操作の入力、保存する材料別の確定量と由来、変更を締め切る時点を定義する。重量更新と投入が同じ版を指定した場合の結果を示す。 | New |
| R-03 | Major | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u2-single-dish/functional-design/functional-spec.md > 記録の訂正と障害 | 調味料を入れる前に「投入済み」を誤タップし、次の操作を表示してから「未投入」に訂正した場合、保留後にどの操作で元の工程・後続工程をどの状態に戻すかが定義されていない。AC3.4.2が求める現物確認後の再開をたどれない。 | 後続工程が未着手・着手済みの場合それぞれについて、未投入・投入済み・不明の確認後の状態、保留解除条件、表示する次の操作を記し、二重投入が起きない例を示す。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability | PASS、指摘0件 | 上流の受け入れ条件9件は設計ファイルまたは担当単位に対応する。 |
| C1・C2の入力と画面操作の照合 | 実測入力を渡す項目と、連動調味料の対応関係が未定義 | 例示の計算結果を再計算できるが、任意の対応レシピで画面から確定する経路が決まらない。 |

### Summary

きゅうり305gに連動するレモン5gと塩2.5gの計算は一致する。調整対象と実測量を保存まで渡す方法、投入記録を訂正した後に安全に再開する方法を補う必要がある。
