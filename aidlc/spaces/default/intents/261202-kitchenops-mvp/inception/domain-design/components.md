# KitchenOpsの構成と責務

```yaml
components:
  - name: RecipeCompiler
    summary: "定義を検証し、人数とリビジョン付きの食事に展開する。"
    behaviour: "共通手順と味付けを展開して材料を一度だけ計上する。IDは献立内の料理出現位置と工程を含む。同じ料理を複数回使っても衝突しない。"
    responsibilities: ["定義の構造と参照の検証","フェーズ展開","分量換算","器具の事前検証"]
    depends_on: []
    dependents: [{"component":"Shopping","interaction":"指定人数の食事と材料を得る"},{"component":"KitchenApp","interaction":"献立のプレビューと開始用の食事を得る"},{"component":"CatalogCli","interaction":"読んだ定義を検証・コンパイルする"}]
    entities: [{"name":"Playbook","identifier":"id","attributes":["name","phases"]},{"name":"Flavor","identifier":"id","attributes":["name","baseServings","ingredients"]},{"name":"Recipe","identifier":"id","attributes":["name","baseServings","ingredients","playbook","flavor","bindings","exclusiveResources"]},{"name":"MealPlan","identifier":"week","attributes":["meals"]},{"name":"Kitchen","identifier":"id","attributes":["resources"]},{"name":"Policy","identifier":"id","attributes":["planningHints","overlapMarginSeconds"]},{"name":"CompiledMeal","identifier":"mealId","attributes":["date","slot","servings","catalogRevision","dishes","steps","kitchen","policy","portions"]}]
  - name: MealScheduler
    summary: "現在時刻に応じて提示できる操作と待つ理由を返す。"
    behaviour: "引数の食事・進捗・時刻だけを読む純粋な選択。未確認の期限を先に処理し、監視中は別作業の開始を許可しない。待ち時間の境界は最初のタイマー満了までとし、確認猶予を加算しない。"
    responsibilities: ["候補の依存関係","人・器具の空き","待ち時間の確認と優先順位"]
    depends_on: []
    dependents: [{"component":"CookingRuntime","interaction":"最新の状態で開始・確認の可否を求める"}]
    entities: []
  - name: CookingRuntime
    summary: "現実の調理に対応する記録と確定済みの状態を管理する。"
    behaviour: "新規開始・再開・確認・訂正を同じ遷移規則に通す。記録中の別献立の開始を拒否し、元の食事の再開先を返す。確認待ちの期限があれば新規工程を受け付けない。"
    responsibilities: ["開始時スナップショット","イベント","タイマー","保留","振り返りの保存・出力"]
    depends_on: [{"component":"MealScheduler","interaction":"最新の状態で開始・確認の可否を求める","style":"sync"}]
    dependents: [{"component":"KitchenApp","interaction":"進捗の復元・操作の記録・次の案内と振り返りの出力を求める"}]
    entities: [{"name":"CookingSession","identifier":"sessionId","attributes":["compiledMeal","status","version","stepStates","timerDeadlines","holds","events","feedback"],"references":[{"entity":"CompiledMeal","owned_by":"RecipeCompiler","relationship":"開始時に値を複製して保持する"}]},{"name":"CookingEvent","identifier":"eventId","attributes":["sessionId","stepId","action","occurredAt","confirmation","correction"]},{"name":"Feedback","identifier":"sessionId","attributes":["recipeId","stepId","catalogRevision","taste","ease","categories","note"],"references":[{"entity":"CompiledMeal","owned_by":"RecipeCompiler","relationship":"保存済みCookingSessionのスナップショットの料理IDと任意の工程IDを参照し、そのcatalogRevisionで出力する"}]}]
    external_dependencies: [{"name":"IndexedDB","kind":"database","purpose":"同じ端末で進行中の食事と履歴を一貫して永続化する"}]
  - name: Shopping
    summary: "選択した食事の材料から買い物リストを生成する。"
    behaviour: "人数反映済みの材料を材料キーと単位で集約し、期間・人数・リビジョン付きの同一結果からコピー用テキストとJSON・Markdownを作る。"
    responsibilities: ["期間の選択","集計","買い物リストの出力"]
    depends_on: [{"component":"RecipeCompiler","interaction":"指定人数の食事と材料を得る","style":"sync"}]
    dependents: [{"component":"KitchenApp","interaction":"期間と人数を指定して同じリストの表示・コピー・出力を行う"},{"component":"CatalogCli","interaction":"同じカタログから買い物リストを生成する"}]
    entities: [{"name":"ShoppingList","identifier":"listKey","attributes":["catalogRevision","range","servings","items"]}]
  - name: KitchenApp
    summary: "端末上で献立から調理・振り返りまでを提示する。"
    behaviour: "ビルド時にCatalogCliの静的カタログを読み込み、同じ定義とリビジョンをプレビューと買い物に渡す。人数変更は各定義の基準人数から再計算する。同じセッションを外側・内側の画面に描画する。開閉・履歴閲覧は状態遷移を起こさない。期限制御をドメイン側で再確認し、保留中は再投入を案内しない。"
    responsibilities: ["5画面の表示","状態更新","ユーザー入力","オフライン表示"]
    depends_on: [{"component":"RecipeCompiler","interaction":"献立のプレビューと開始用の食事を得る","style":"sync"},{"component":"CookingRuntime","interaction":"進捗の復元・操作の記録・次の案内と振り返りの出力を求める","style":"async"},{"component":"Shopping","interaction":"期間と人数を指定して同じリストの表示・コピー・出力を行う","style":"sync"}]
    dependents: []
    entities: []
    external_dependencies: [{"name":"Service Worker / Cache Storage","kind":"cache","purpose":"初回読み込み済みのアプリをオフラインで開く"}]
  - name: CatalogCli
    summary: "定義を検証し、静的カタログとリストを同じリビジョンから生成する。"
    behaviour: "全レシピを検証し、検証済みの共通手順・味付け・レシピ（各基準人数と換算前の分量）・週間献立・器具・方針・catalogRevisionを一つの静的カタログに生成する。共通手順の変更が献立に及ぼす差分を比較可能にする。失敗時に途中の成果物を完成品として公開しない。"
    responsibilities: ["YAMLのロード","リビジョンの確定","検証・コンパイル・差分の出力"]
    depends_on: [{"component":"RecipeCompiler","interaction":"読んだ定義を検証・コンパイルする","style":"sync"},{"component":"Shopping","interaction":"同じカタログから買い物リストを生成する","style":"sync"}]
    dependents: []
    entities: []
    external_dependencies: [{"name":"Git / ファイルシステム","kind":"other","purpose":"原本とリビジョンを読み、生成結果を書き出す"}]
```

## Component Diagram

```mermaid
flowchart TD
    RecipeCompiler[RecipeCompiler]
    MealScheduler[MealScheduler]
    CookingRuntime[CookingRuntime]
    Shopping[Shopping]
    KitchenApp[KitchenApp]
    CatalogCli[CatalogCli]
    CookingRuntime -->|sync| MealScheduler
    Shopping -->|sync| RecipeCompiler
    KitchenApp -->|sync| RecipeCompiler
    KitchenApp -->|async| CookingRuntime
    KitchenApp -->|sync| Shopping
    CatalogCli -->|sync| RecipeCompiler
    CatalogCli -->|sync| Shopping
```

## Component Summary

下表は図のテキスト版。呼び出し先は実行時の依存を表す。値として渡す共通データ型は呼び出しに含めない。

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| RecipeCompiler | 定義を検証し、人数とリビジョン付きの食事に展開する。 | なし | Shopping、KitchenApp、CatalogCli | Playbook、Flavor、Recipe、MealPlan、Kitchen、Policy、CompiledMeal |
| MealScheduler | 現在時刻に応じて提示できる操作と待つ理由を返す。 | なし | CookingRuntime | なし |
| CookingRuntime | 現実の調理に対応する記録と確定済みの状態を管理する。 | MealScheduler | KitchenApp | CookingSession、CookingEvent、Feedback |
| Shopping | 選択した食事の材料から買い物リストを生成する。 | RecipeCompiler | KitchenApp、CatalogCli | ShoppingList |
| KitchenApp | 端末上で献立から調理・振り返りまでを提示する。 | RecipeCompiler、CookingRuntime、Shopping | なし | なし |
| CatalogCli | 定義を検証し、静的カタログとリストを同じリビジョンから生成する。 | RecipeCompiler、Shopping | なし | なし |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| Playbook | RecipeCompiler | id | name, phases | — |
| Flavor | RecipeCompiler | id | name, baseServings, ingredients | — |
| Recipe | RecipeCompiler | id | name, baseServings, ingredients, playbook, flavor, bindings, exclusiveResources | — |
| MealPlan | RecipeCompiler | week | meals | — |
| Kitchen | RecipeCompiler | id | resources | — |
| Policy | RecipeCompiler | id | planningHints, overlapMarginSeconds | — |
| CompiledMeal | RecipeCompiler | mealId | date, slot, servings, catalogRevision, dishes, steps, kitchen, policy, portions | — |
| CookingSession | CookingRuntime | sessionId | compiledMeal, status, version, stepStates, timerDeadlines, holds, events, feedback | CompiledMeal |
| CookingEvent | CookingRuntime | eventId | sessionId, stepId, action, occurredAt, confirmation, correction | — |
| Feedback | CookingRuntime | sessionId | recipeId, stepId, catalogRevision, taste, ease, categories, note | CookingSessionの開始時CompiledMeal（料理・任意の工程・リビジョン） |
| ShoppingList | Shopping | listKey | catalogRevision, range, servings, items | — |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| CookingRuntime | IndexedDB | database | 同じ端末で進行中の食事と履歴を一貫して永続化する |
| KitchenApp | Service Worker / Cache Storage | cache | 初回読み込み済みのアプリをオフラインで開く |
| CatalogCli | Git / ファイルシステム | other | 原本とリビジョンを読み、生成結果を書き出す |

## Rationale

| 構成要素 | 独立させる理由 |
|---|---|
| RecipeCompiler | UI・CLI・買い物で同じ入力検証と人数換算を使う。 |
| MealScheduler | 時計と進捗を与えて、副作用なしに優先順位・境界をテストする。 |
| CookingRuntime | 画面遷移や時計の再評価から、確認済みの現実の操作を分離する。 |
| Shopping | 食材の集計結果を一覧・コピー・ファイルで共有する。 |
| KitchenApp | 端末の表示と入力だけを担当し、開閉で調理記録を変更しない。 |
| CatalogCli | ブラウザーにファイル読み込み・Git・配布用処理を持ち込まない。 |

スケジューラーを実行管理に含めるとファイルは減るが、再評価と状態変更を混同しやすい。純粋な選択と状態遷移を別モジュールにする案を採る。モジュール分割は可逆で、別サービスを導入しない。[設計判断](decisions.md)

[承認済み要件](../requirements-analysis/requirements.md)・[利用シナリオ](../user-stories/stories.md)・[開発手順](../practices-discovery/team-practices.md)・[画面設計](../refined-mockups/mockups.md)
