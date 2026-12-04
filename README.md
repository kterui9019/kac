# kac
kitchen as code

### GitHub Pages で開く

公開後は [KitchenOps](https://kterui9019.github.io/kac/) からサンプルの週間献立を開けます。初回はオンラインで開き、画面に「オフラインで利用できます」と表示されるまで待ちます。

初回の公開設定では、リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選びます。公開・更新時は **Actions → KitchenOps → Run workflow** で `main` を選んで実行します。ルートと公開パスのブラウザー試験が通ると、許可済みのサンプルだけを含む `out/` を公開します。公開環境に承認者を設定した場合は、その承認後に配布されます。

`NEXT_PUBLIC_BASE_PATH=/kac npm run build` と `NEXT_PUBLIC_BASE_PATH=/kac npm start` を順に実行すると、同じ構成をローカルの `http://127.0.0.1:3000/kac/` で確認できます。公開パス用の実ブラウザー試験は `NEXT_PUBLIC_BASE_PATH=/kac npm run test:e2e` で実行します。

## KitchenOpsを動かす

Node.js 24とnpmで動作します。Gitで管理されたレシピと献立を端末向けの静的サイトにコンパイルします。

```sh
npm ci
npm run dev
```

開発画面は http://127.0.0.1:3000/ です。12月7日〜13日（2026-W50）の夕食を選んで人数を調整し、「材料と手順を確認」から調理を始めます。「買い物リスト」の「食事ごとの人数を変更」からも未開始の食事の人数を調整できます。材料の目安、コピー、保存ファイルと週間献立の人数に反映されます。たとえば買い物ではきゅうり244gが目安でも、調理プレビューの材料欄できゅうりの数字をタップして305gに変えると、レモン果汁5g、塩2.5gに変わります。そのまま調理を開始すると入力が引き継がれます。そのままの分量で開始した場合や空欄の場合は、調理中に量れます。

### 確認・ビルド

```sh
npm run validate
npm run compile
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

ビルド成果物は `out/` です。公開先を設定していなくても、`npm start` で本番と同じ静的アプリを確認できます。開発用サーバーではサービスワーカーを登録しません。

### スマートフォンとオフラインでの確認

1. PC上の Chromium では `npm run build`、`npm start` の順に実行し、`http://127.0.0.1:3000/` を開きます。実機では、既存のアクセス制御されたHTTPSの静的ホスト、またはAndroidのUSBデバッグで端末のlocalhostを使います。USB接続を許可したAndroidはPCで `adb reverse tcp:3000 tcp:3000` を実行し、スマホのChromeで `http://localhost:3000/` を開きます。同じ信頼できるWi-Fiでの画面確認には `npm start -- --host 0.0.0.0 --port 3000` とPCのLANアドレスが使えます。通常のLAN上のHTTPではPWAの初回準備ができません。
2. 初回はオンラインで開き、ページ末尾の「オフラインで利用できます」を確認します。必要に応じてブラウザーのメニューからホーム画面に追加します。サンプルの12月8日の主菜と副菜を選び、待ち時間を開始して「中断する」を押します。通信を切って同じURLを再読込し、残り時間・期限超過と投入履歴を確認します。
3. 料理が全部終わったらそのまま週間献立へ戻れます。「振り返りを記録」では料理ごとに味・作りやすさ・工程・メモを端末に保存できます。同じ終了画面を開き直してJSON・Markdownを取得すると、調理開始時のrecipeIdとcatalogRevision、選んだ場合はstepIdを確認できます。

オフライン資産をすべて取得した世代を使い、セッションと評価はIndexedDBに保存します。端末のサイトデータ消去やブラウザーによるストレージ削除後は復元できません。画面が閉じていても絶対期限は経過します。画面ロック中の通知は保証されないため、調理中は画面を開いてください。家電の自動制御、実機での仕上がり、家庭での塩分濃度は未検証です。モバイルE2EはChromiumで画面幅と端末操作を再現します。

PRとmainではサンプル限定のカタログ・買い物リスト・静的PWAを検査します。mainの成功結果はGitリビジョン付き成果物として取得できます。個人の献立や振り返りを含む配布にはアクセス制御が必要です。本番公開には別途承認が必要です。

### 買い物の出力

`npm run compile` が各サンプル週の `generated/shopping/<週>/shopping.json` と `shopping.md` を生成します。静的ビルドでも同じファイルを `/shopping/<週>/` 以下に収録します。JSONには両端を含む期間、各食事の人数、元の単位、カタログのGitリビジョンが入ります。期間や人数を変える例です。 同じ出力先で再生成すると、献立から取り下げた週の生成済みリストは削除されます。手動保存するファイルには別の名前を付けてください。既存ファイルの内容が生成物と異なるときは、そのファイルを保護して終了します。

```sh
npm run --silent shopping -- --from 2026-12-07 --through 2026-12-10 --count 2026-12-08/dinner=4
npm run shopping -- --from 2026-12-07 --through 2026-12-10 --out generated/list.md
```

`--count` は食事ごとに繰り返せます。指定のない食事は献立の人数が使われます。外部エージェントはリビジョンを確認し、包装量・在庫・注文内容を別途確認してください。

### 献立を追加する

`data/recipes/` と `data/flavors/` の既存IDから料理を選び、`data/meal-plans/<ISO週>.yaml` に日付、食事枠、人数、主菜・副菜を記述します。新規の料理は既存のプレイブックを優先し、追加したYAMLの参照・器具・加熱条件・完了確認を検証してください。作者用の入力は `npm run validate -- --local` と `npm run --silent shopping -- --local --from 2026-12-07 --through 2026-12-13` でローカル検証できます。共有サンプルとして配布する変更だけ、公開ファイル一覧と食事ID一覧をレビューして更新します。生成JSONは常にYAMLから作り直します。詳しいレビュー項目は [AGENTS.md](AGENTS.md) にあります。
