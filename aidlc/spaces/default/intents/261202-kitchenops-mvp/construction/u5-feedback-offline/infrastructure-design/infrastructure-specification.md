# オフライン対応静的パッケージ

[論理構成](../nfr-design/logical-components.md)、[性能](../nfr-design/performance-design.md)、[保護](../nfr-design/security-design.md)、[全体構成](../../../inception/domain-design/components.md)、[機能](../functional-design/functional-spec.md)と[C5](../../../inception/contract-design/contract-summary.md)に従う。

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 実行・ネットワーク | 端末のブラウザー、localhostまたはHTTPSの静的オリジン | SWとWake Lockのsecure context条件、サーバーなしで受入可能 |
| 保管 | サンプルのビルドはout/、端末の記録は既存IDB、静的資産はバージョン別Cache Storage | キャッシュ更新で調理記録を消さない |
| 環境 | 開発者PC／既存CI。検証先未設定なので静的成果物を渡す | 本番配布は個別の承認後 |
| IaC・サイズ | 新規クラウドなし、既存Nodeジョブで最終出力を一度列挙しハッシュ化 | 7日分のローカルアプリ |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| 静的サーバー | PWA資産を配信 | ルートスコープのSWを正しいJS MIMEで返し、毎回再検証できるようにする。manifestとアイコンも適切なContent-Typeで配信 | 不明なURLを200のHTMLで偽装しない |
| Service WorkerとCache Storage | オフライン起動 | 完全取得できた1世代を使用、更新待機中は旧版で継続 | 初回の準備表示は全資産の保存・有効化後に限定 |
| IndexedDB | セッションと評価 | 既存v1入力の読み取り、タブ間で整合する終了記録の更新 | ローカルのサイトデータを削除した場合は復元不可 |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| セッションと取引境界 | U2/U3 | U5 | 現行ポインタと完了記録を区別。IDBの更新はドメイン操作から |
| サンプル配布物・カタログ | U1/U4 | U5 | 許可済み静的資産を検証後にキャッシュ対象へ |

