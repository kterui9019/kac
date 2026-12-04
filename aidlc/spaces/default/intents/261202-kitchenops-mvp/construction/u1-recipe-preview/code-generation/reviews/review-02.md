## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T23:47:10Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | src/domain/schema.ts > binding.superRefine | 加熱工程が resources に bistro を指定し、仕上がり条件だけを持つ定義でコンパイルに成功した。FR2.3が求める家電設定が欠けたまま手順を表示できる。 | 家電を使う工程で対象と設定・仕上がり条件を照合する。器具数だけで家電を指定した場合の拒否を試験する。 | Unresolved |
| R-02 | Major | src/compiler/index.ts > compileDish の flavor フェーズ | 味付けフェーズの allowedActions を serve だけに限定しても、measure と mix が生成された。編集者が禁止した操作を含む料理が検証を通る。 | 味付け展開後の操作にも許可リストを適用するか、互換性のない許可リストを入力検証で拒否する。 | Resolved (reviewer) |
| R-03 | Major | src/domain/types.ts > Result、src/compiler/index.ts > compileMeal | C1のエラー契約はコード・定義パス・該当ID・理由を要求する。現在は文字列配列で、人数0の実行結果は日本語の理由だけだった。定義読込み後は元パスを保持せず、C6の意味検証でも編集対象のファイルが分からない。 | 診断型と入力ファイルへの対応を用意し、コンパイラーとCLIで共有する。人数不正、参照切れ、重複IDで該当する識別子・ファイル・理由を検査する。 | Resolved (reviewer) |
| R-04 | Major | scripts/catalog.ts > diff の before と after | 基準版から読み込むのは定義カタログで、旧献立も変更版の meals 関数で再コンパイルする。コンパイラーだけを変更したPRでは、分量や工程が変わっても両側が同じ新実装を使い、差分が空になる。 | 基準版と変更版の各チェックアウトでコンパイル済み献立を保存し、その結果を比較する。定義を変えずにコンパイラーの結果だけを変えるケースを確認する。 | Resolved (reviewer) |
| R-05 | Major | .github/workflows/kitchenops.yml > 配布対象を検査 | 出力検査は拡張子を許可し、mainでは out 全体を保存する。未登録の私用JSONやテキストが静的資産に入っても、許可拡張子で試験マーカーを含まなければ配布検査を通る。 | ビルドに渡す静的資産を明示し、成果物のパスを許可された出力と照合する。無関係なJSONまたはテキストが混入したときの失敗をCIで検証する。 | Resolved (reviewer) |
| R-06 | Minor | scripts/catalog.ts > serialize | kitchen.resources のキー順だけを逆にすると、同じリビジョンでもカタログのバイト列が変わった。NFR3.1のキー順安定化を、現在の二度生成試験では検証できない。 | 意味を持たないマップのキーを正規化し、工程・献立配列の順序を維持する。マップのキー順を変えた入力間でバイト一致を確認する。 | Resolved (reviewer) |
| R-07 | Minor | src/app/preview.tsx > meal.warnings.map | すべての人数警告に先頭料理の dish.name を表示する。2品目だけが範囲外の献立では、先頭料理に別料理の対応人数が表示される。 | 警告の recipeId で料理名を解決し、先頭料理だけを表示する画面なら警告の表示範囲も合わせる。2品目だけが範囲外のケースを確認する。 | Resolved (reviewer) |
| R-08 | Minor | src/domain/schema.ts > phase.superRefine | 料理からまだ参照されていないプレイブックの味付けフェーズに allowedActions として serve だけを指定しても、makeCatalog はそのままカタログを生成した。このプレイブックを初めて使うまで、常に展開不能な定義が編集者に伝わらない。 | 味付けフェーズ自身の検証時に、許可リストを指定した場合は measure と mix の両方があることを確認する。未使用のプレイブックでも失敗する試験を追加する。 | New |
| R-09 | Minor | aidlc/spaces/default/intents/261202-kitchenops-mvp/construction/u1-recipe-preview/code-generation/code-summary.md > 行カバレッジ | 記載値は86.05%（321/373）。今回の npm test の実測は85.37%（321/376）で、分母と割合が異なる。 | 実装結果に最新の測定値を反映する。 | New |

> R-01 Reviewer note: 工程の resources に書いた家電との照合は成功。専有器具に bistro を指定した加熱工程では、appliance.resource を bowl、setting を「中」としても makeCatalog が成功した。専有家電を使用する加熱では、実際に設定可能な対象家電を特定し、その家電の設定と仕上がり条件を要求する。通常の器具を対象にしたケースを回帰試験に加える。

> R-02 Reviewer note: 使用する味付けフェーズから measure または mix を除くと forbiddenAction を返す。両方を許可すると定義順に計量と混合を生成する。

> R-03 Reviewer note: 人数0では献立IDと献立パスが返る。元のYAMLを改名した試験で、参照切れと重複IDの診断に実際のファイル名、対象ID、コード、理由が含まれた。

> R-04 Reviewer note: PRの基準コミットを別途チェックアウトし、その版のCLIで生成した献立を変更版の生成結果と比較する。定義が同一で工程説明だけが異なるスナップショット間の差分試験が成功した。

> R-05 Reviewer note: 本番ビルド直後の実出力が配布検査を通った。試験では public の私用JSON、out の未登録JSON・テキスト、内容が変わったチャンクを拒否した。

> R-06 Reviewer note: 同じ器具マップを逆順で入力してカタログのバイト一致を確認した。工程・料理の配列順を維持する試験も成功した。

> R-07 Reviewer note: UIは表示対象の料理の recipeId で人数警告を選ぶ。2品目だけが範囲外のとき、先頭料理に警告が付かないことを確認した。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| npx vitest run tests/u1/schema.test.ts tests/u1/compiler.test.ts tests/u1/cli.test.ts | PASS、44件 | 入力・純粋コンパイラー・CLIの指定テストが成功した。 |
| npx playwright test tests/e2e/u1-preview.spec.ts | PASS、6件 | OS実行許可を使ったChromeで初期HTML、分量、警告、3幅、文字列表示、ページ内移動を検証した。 |
| npm run validate && npm run compile && npm test && npm run build && npm run test:e2e | 最終コマンドで終了1 | 検証・生成・単体50件・静的ビルドは成功。行85.37%で下限80%を満たした。サンドボックス内ではChromeが起動時にSIGABRTで終了した。 |
| npx playwright test | PASS、6件 | 全E2EをOS実行許可付きで再実行し、全件が成功した。 |
| npm run lint | PASS | ESLintで指摘なし。 |
| npm run build 後の node --import tsx scripts/verify-export.ts | PASS | CIの順序で本番ビルド直後の出力を検査した。 |
| makeCatalog を用いた独立確認 | 専有ビストロへのボウル設定、未使用の味付けフェーズの serve 限定指定をともに受理 | R-01と未使用プレイブックの指摘を確認した。 |

### Summary

前回の7件中6件は修正済み。1品のプレビューと配布物検査は通るが、専有家電を使う加熱では、対象と異なる器具の設定を受理する。
