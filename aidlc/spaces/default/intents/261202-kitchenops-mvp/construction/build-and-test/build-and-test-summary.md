# 静的ビルドとブラウザー試験の結果

ローカルと CI で Pages 用の配布物を検証した。GitHub での公開は保留中。非公開の kac で Pages を有効化する要求に対し、GitHub が現在のプランでは利用できないと回答した（HTTP 422）。実サイトの表示確認は公開先の決定後に行う。

各単位の `code-generation/code-generation-plan.md`、`unit-test-instructions.md`、`code-summary.md` を参照した。以下の NFR 番号は各単位の `nfr-requirements/performance-requirements.md` と `security-requirements.md` に対応する。画面幅による検証はデスクトップ Chrome によるスマホ表示の近似。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| U1–U5 NFR1.1 | 各単位の表示・操作要件 | モバイル幅の表示・進行 | ルート配信で320〜800pxのレシピ、調理、週表示、終了の幅変更シナリオが成功 | Chromium、tests/e2e/u1〜u5 | build-and-test | Met |
| U1 NFR2.1 / 3.1 | U1 初期表示・決定性 | 静的表示と再現可能なコンパイル | 2人・4人のプレビューと正常・異常入力、生成結果の照合に成功 | tests/u1、tests/e2e/u1-preview.spec.ts | build-and-test | Met |
| U2 NFR2.1 / 2.2 / 3.1 | U2 保存・時刻・競合 | 再読込後の期限維持、競合時の二重記録0件 | 保存失敗、別タブ、タイマー境界の検査が成功 | tests/u2、Chromium u2-storage・u2-cooking | build-and-test | Met |
| U3 NFR2.1 / 3.1 / 3.2 | U3 期限と器具占有 | 現物確認まで占有維持、同時 active は最大1件 | 安全な待ち時間と監視加熱の切替、競合、期限到達を検証 | tests/u3、Chromium u3-multi-dish | build-and-test | Met |
| U4 NFR2.1 / 3.1 | U4 買い物 | 7食14品の集計1秒未満、同一入力から同一出力 | 時間閾値内。オフラインで画面・保存・CLIの出力を照合 | tests/u4/shopping.test.ts、Chromium u4-weekly-shopping | build-and-test | Met |
| U5 NFR2.1 / 2.2 / 3.1 | U5 オフライン・保存 | 旧世代からの復帰、二重保存防止、Wake Lock 拒否後の進行 | 通信遮断・新世代の取得失敗で旧版から再開。保存・画面ロックの異常系も成功 | tests/u5、Chromium u5-finish-offline | build-and-test | Met |
| U1–U5 NFR4.x | 各単位の保護要件 | 配布許可リストの遵守、個人記録の分離、無効入力の拒否 | 出力内容・パス、秘密情報のダミー文字列、オフライン操作、保存失敗を検証 | scripts/verify-export.ts、tests/u1、tests/u4、tests/u5、CI verify | build-and-test | Met |
| 行カバレッジ | 全単位の Testing Contract | 80%以上 | 80.59%（1192/1479行）、181件成功 | npm test、Vitest V8 | build-and-test | Met |
| マージ前の CI | 全単位の Testing Contract | CI で選択試験を実行 | PR #1 の KitchenOps が成功 | [GitHub Actions](https://github.com/kterui9019/kac/actions/runs/47325857112) | ci-pipeline | Met |
| Pages 形式での動作 | U5 追加配布条件 | /kac/ 内で完結し、オフライン復帰できる | 本番出力をローカルの /kac/ にマウントした Chrome 試験5件成功 | tests/e2e/pages.spec.ts、u5-finish-offline.spec.ts | build-and-test | Met |
| 公開 HTTPS で週間献立を表示 | U5 追加配布条件 | 実サイトを開ける | /kac/ は404。Pages の有効化で422 | GitHub Pages API、公開 URL の確認 | 公開 | Not Met |

全48件の要件・受け入れ条件と実装ファイルの対応は [単位間の対応表](cross-unit-traceability.md) に記載した。
