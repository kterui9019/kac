# KitchenOps のデータと操作の受け渡し

調理中の画面は「次にできる操作」を問い合わせる。利用者が押した操作は記録の保存に成功して初めて確定する。以下のコードは実装時の型・関数契約を表す。

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 | U2・U3・U4、CLI | 共有型・同期関数・ビルド時JSON | RecipeCompiler、入出力はCatalogCli |
| C2 | U2 | U3・U5 | 端末内トランザクション | CookingRuntime |
| C3 | U2、拡張はU3 | U3・U4・U5 | 純粋関数と実行管理を介した画面操作 | MealScheduler、確定はCookingRuntime |
| C4 | U4 | U5・CLI・外部の買い物支援者 | 期間選択・静的JSONとMarkdown | Shopping |
| C5 | U5 | 外部のレシピ改善担当者 | 保存・任意のファイル出力 | CookingRuntime |
| C6 | U1 | 外部のレシピ編集者・CI | YAML入力・CLI終了状態・JSON成果物 | CatalogCli |

## C1 食事のコンパイル

```ts
type Portion = { id: string, name: string, key?: string, amount: number, unit: string }
type Catalog = { schemaVersion: 1, catalogRevision: string, definitions: ValidatedDefinitions }
compileMeal(catalog: Catalog, mealId: string, servings: number): Result<CompiledMeal, Diagnostic[]>
```

ValidatedDefinitionsは検証済みの全プレイブック、料理・味付けの元分量と各基準人数、週間献立、器具、方針。CompiledMealは食事ID、日付・枠・人数、リビジョン、器具・方針、献立順の料理（出現位置付きdishId、recipeId、専有器具、材料）、依存関係付き工程と開始時警告を持つ。工程は設計書§7.1のIRに従い、計量投入と準備済み材料参照の区別、対象家電・設定・完了条件を引き継ぐ。識別子は同じ入力から再現できる。人数変更で再計算する対象は量で、加熱設定・タイマーは原定義を用いる。エラーはコード、定義パス、該当IDと理由を返す。解消不能な器具不足では開始不可。

## C2 セッションの確定と復元

保存側は時計関数を受け取り、書込みトランザクションが最新の記録を読んだ時点で呼ぶ。その同じ時刻で期限・器具を再判定し、受理したイベントを記録する。

```ts
startSession(meal: CompiledMeal, nowMs: number): Promise<Result<Session, Failure>>
loadCurrentSession(): Promise<Result<Session | null, Failure>>
loadSession(id: string): Promise<Result<Session, Failure>>
type Command = { sessionId: string, expectedVersion: number } & (
  { action: 'correct', stepId: string, eventId: string, observed: 'added'|'notAdded'|'unknown' } |
  { action: Exclude<Action, 'correct'>, stepId?: string, confirmation?: string })
apply(command: Command, nowMs: number): Promise<Result<Session, Failure>>
type Failure = { code: 'alreadyCooking', sessionId: string } |
               { code: 'stale' | 'invalid' | 'unreadable' | 'storage' }
```

Actionは開始・完了・待ち開始・待ち確認・中断・再開・保留・現物確認と訂正。操作に応じて対象工程と確認内容を必須とする。セッションにはschemaVersion、sessionId、整数version、開始時の食事の複製、状態、工程別の状態・投入記録・絶対期限（Unixミリ秒）、保留と追記式イベントを含む。新規開始は未完了の食事との排他を含めて確定し、競合時はそのsessionIdを返す。更新はIndexedDBの同一書込みトランザクションで最新版を読み、版・工程・状態・その時点の実行可能性を検証してイベントと状態を一緒に保存する。staleは最新状態を再読込する。保存成功が不明なときは再読込し、実際の投入も確認してから再試行する。誤タップ訂正は元イベントを参照し、未投入・投入済み・不明の実態を記録する。

別日の夕食で開始を押したときは、競合結果のsessionIdで元の食事を開く。オフラインでアプリを再起動したときはloadCurrentSessionで端末内の未完了セッションを探す。存在しなければnullを返す。訂正は指定されたeventIdが同じsessionId・stepIdの履歴にあることを確認してから追記する。

通常の献立変更では保存形式を維持し、開始時の食事を使う。非互換な旧形式の表示・移行はMVPの対象外とする。読めない状態を空の履歴として調理に使わない。

## C3 現在の案内・進捗

```ts
selectNext(meal: CompiledMeal, progress: Progress, nowMs: number): Guidance
type Guidance = { current: 'start'|'continue'|'startWait'|'confirm'|'blocked'|'finished',
                  stepId?: string, reason?: string, due: string[], activeId?: string }
```

U2では1品から同じ関数を使う。U3で複数品の依存、器具の占有、見積時間と余裕、タイマー期限制約を追加する。画面は記録済みの料理別進捗と期限から残り時間を表示する。期限到達中は未着手の工程を開始できない。監視中の操作があればその料理と安全な停止の案内を期限警告に添える。満了だけで完了・器具解放を行わない。待ち理由は未確認、器具、時間不足、見積不明、保留、中断を区別する。中断と復帰で期限を再設定しない。

## C4 期間指定の買い物

```ts
type ShoppingList = { schemaVersion: 1, catalogRevision: string,
  from: string, through: string, meals: { mealId: string, servings: number }[],
  items: { key: string, name: string, unit: string, amount: number }[] }
shopping(catalog: Catalog, range: DateRange, servingsByMeal: Record<string, number>): Result<ShoppingList, { code: 'invalidRange'|'invalidServings', mealId?: string }>
```

範囲は献立の日付（YYYY-MM-DD）を両端含みで比較する。未指定人数は各食事の既定値。同一キー（省略時は完全一致名）・単位の材料を原分量から一度だけ集計する。範囲外は除外し、該当食事ゼロは空配列。期間の逆転や不正な人数は入力エラー。項目はキー、単位順、食事は日付・枠順。同じ結果を画面・コピー・JSON・Markdown・CLIで使う。ブラウザー外へは利用者が選んで出力する。

## C5 調理の振り返り

```ts
type Feedback = { schemaVersion: 1, catalogRevision: string, sessionId: string,
  recipeId: string, dishId: string, stepId?: string, taste?: string, ease?: string,
  categories: string[], note?: string }
recordFeedback(sessionId: string, expectedVersion: number, input: FeedbackInput): Promise<Result<Feedback, Failure>>
exportFeedback(feedback: Feedback, format: 'json'|'markdown'): string
```

未評価でも調理を終了できる。保存時は完了済みセッションのスナップショットで対象料理を照合し、工程を選んだときはその料理への所属も検証する。外部出力もそこから得たrecipeId・revisionを維持する。保存失敗を画面に示し、再試行中は入力を維持する。個人メモをビルド成果物に混ぜない。

## C6 編集・検証・生成

```yaml
input: [playbooks, flavors, recipes, meal-plans, kitchen, policy]
schemaVersion: 1
commands: [npm run validate, npm run compile]
outputsByUnit:
  U1: [catalog.json]
  U4: [shopping.json, shopping.md]
failure: { exitCode: 1, diagnostic: [path, id, reason] }
success: { exitCode: 0, revision: git-commit }
```

U1の単独ビルドはカタログ生成までを検証する。U4でCLIからC4を呼び、画面と同じ集計関数の結果を両形式に出力する。全定義を検証後に同じGitリビジョンで生成する。失敗した生成物は配布しない。CIでは基準版と変更版のコンパイル済み献立を比較できるようにする。実行時のサーバー接続・ネットワーク再試行は不要。ビルドと端末で同じ純粋関数を使うことで、CLIとスマートフォンで表示する分量を揃える。

## 変更時の取り決め

生成側が形式とテスト例を管理し、変更時は利用側のテストと照合する。互換な追加フィールドは読み手が無視できる。必須項目の削除、単位や識別子の意味変更は版を上げ、生成側と利用側を同じ変更で更新する。catalogRevisionは献立内容のGitリビジョン、schemaVersionは形式、session.versionは操作の競合判定に使う。

| Contract | Question | Blocks |
|---|---|---|
| 全契約 | 未解決事項なし | なし |

[実装単位](../units-generation/unit-of-work.md)・[依存関係](../units-generation/unit-of-work-dependency.md)・[構成](../domain-design/components.md)・[要件](../requirements-analysis/requirements.md)
