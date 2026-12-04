# シナリオと実装単位

| Story ID | Unit ID | Directory | 担当範囲 |
|---|---|---|---|
| US1.1 | U1; U4 | u1-recipe-preview; u4-weekly-shopping | U1が展開・検証、U4が7日分のデータ追加と全例の検証 |
| US2.1 | U2; U4 | u2-single-dish; u4-weekly-shopping | U2が保存済み記録からの再開、U4が週表示・選択・再開入口 |
| US2.2 | U4 | u4-weekly-shopping | 集計と画面・出力 |
| US3.1 | U1; U2; U3; U4 | u1-recipe-preview; u2-single-dish; u3-multi-dish; u4-weekly-shopping | U1が1品と元分量、U2が機器設定・開始、U3が複数品の開始判定、U4が人数入力を統合 |
| US3.2 | U2 | u2-single-dish | 工程カードと投入確認 |
| US3.3 | U3 | u3-multi-dish | 待ち・器具・時間の管理と調理画面 |
| US3.4 | U2; U3; U5 | u2-single-dish; u3-multi-dish; u5-feedback-offline | U2が保存・復帰、U3が期限再評価、U5がオフラインと開閉E2E |
| US3.5 | U5 | u5-feedback-offline | 味・作りやすさ、工程を選ばなくても料理を指定できる振り返り、開始時の識別子での保存・出力と任意終了 |
| US4.1 | U1; U4; U5 | u1-recipe-preview; u4-weekly-shopping; u5-feedback-offline | U1が検証・生成・CI、U4が買い物生成、U5が配布先未設定時のビルド・公開内容の検査・設定済み検証環境と本番承認の区別・E2E・ドキュメント |

各単位内では対象の入力定義・純粋なロジック、そのテスト、UI・CLI接続と実動作の確認を進める。各画面の担当は[単位一覧](unit-of-work.md)に記載する。
