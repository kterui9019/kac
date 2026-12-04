# 週別カタログと買い物成果物

[論理構成](../nfr-design/logical-components.md)、[性能設計](../nfr-design/performance-design.md)、[保護設計](../nfr-design/security-design.md)を、[機能設計](../functional-design/functional-spec.md)と[コンポーネント](../../../inception/domain-design/components.md)の境界で実現する。

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| 実行 | 既存Next.js静的ビルドとNode CLI | U1のコンパイラーに同じ入力を渡す |
| 経路 | ローカルHTTPまたは既存の保護された静的ホスト | 端末から外部APIへ買い物情報を送信する経路は不要 |
| 保管 | GitのYAML、ローカル生成ディレクトリ、許可済み静的サンプル | 実測のセッションは端末のIndexedDBに保持 |
| 環境 | 開発者PCと既存CI。今回の配布先は未設定 | mainで静的成果物を取得可能にする |
| IaCと規模 | 追加クラウド資源なし、既存CIの1ジョブ | 7食単位の計算をプロセス内で完結 |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| 既存静的ファイルサーバー | カタログと週別のJSON・Markdownの配信 | 共有サンプルのみに固定 | 本番配布は行わない |
| GitHub Actionsの既存成果物 | Git SHA単位のビルド保持 | mainが全検査を通過した時だけ | 戻す場合は検証済みの旧SHAを選択 |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| C1カタログ・静的ビルド | U1 | U4・U5 | 同じリビジョンを入力、検証済みサンプルを出力 |
| 調理セッション | U2/U3 | U4 | 再開する食事の特定のみ、週や買い物の選択で書き換えない |

