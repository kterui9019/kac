# 料理プレビューの画面

ページの見出しは料理名。直下に人数とプレイブック名、次に材料名・量・単位と使用器具を並べる。「手順」の番号付き一覧に対象材料とその分量を併記し、計量カードが一枚ごとに独立していることを確認できる。材料名と数値は折り返しても対応がずれない一行のグループにする。

プレビューはコンパイル済み料理を引数として受け取り、共有の分量計算結果を描画する。画面のローカル状態に調理記録は置かない。初回は1品、既定人数を表示する。複数品選択と人数入力はU4で接続し、調理中の操作カードはU2で追加する。1カラムで左右にスクロールせず、文字サイズ変更時も意味順を維持する。広い画面では読みやすい行幅に制限する。

[担当範囲](../../../inception/units-generation/unit-of-work.md)・[利用シナリオ対応](../../../inception/units-generation/unit-of-work-story-map.md)・[要件](../../../inception/requirements-analysis/requirements.md)・[構成](../../../inception/domain-design/components.md)・[データ契約](../../../inception/contract-design/contract-summary.md)。
