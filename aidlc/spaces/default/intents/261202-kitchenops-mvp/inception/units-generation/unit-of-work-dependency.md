# 単位間の依存関係

```yaml
units:
  - name: u1-recipe-preview
    kind: ui
    depends_on: []
  - name: u2-single-dish
    kind: ui
    depends_on: [u1-recipe-preview]
  - name: u3-multi-dish
    kind: ui
    depends_on: [u1-recipe-preview, u2-single-dish]
  - name: u4-weekly-shopping
    kind: ui
    depends_on: [u1-recipe-preview, u3-multi-dish]
  - name: u5-feedback-offline
    kind: ui
    depends_on: [u2-single-dish, u3-multi-dish, u4-weekly-shopping]
```

- U1は後続単位に依存しない。CLIから実データを静的ページに渡し、単独でブラウザー確認できる。
- U2はU1のコンパイル済み料理とプレビューを利用してセッションを開始する。
- U3はU1のIRとU2の記録・操作カードを使って複数品に拡張する。
- U4はU1の元分量で集計し、U3までに導入した複数品の開始経路を週間献立につなぐ。U2のセッション保護はU3を通じて利用する。
- U5はU2の開始時スナップショット・履歴、U3の複数品の進捗、U4の入口を統合試験する。一連の操作を完走できることが条件となる。

この分割には、互いに独立してビルド・試験を完了できる単位の組はない。各単位内のテストケースやサンプル定義の準備は個別に進められる。

U2で試験した1品用の工程選択関数をU3が引き継ぎ、同じ入口で複数品の器具・期限を扱う。
