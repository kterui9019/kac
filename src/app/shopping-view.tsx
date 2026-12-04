"use client";
import { ServingsControl } from "./servings-control";
import { useState } from "react";
import type { Catalog } from "../domain/types";
import { unitNames } from "../domain/units";
import { shopping, type DateRange } from "../shopping";
import { shoppingJson, shoppingMarkdown } from "../shopping/format";

import { download } from "./download";
export function ShoppingView({
  catalog,
  counts,
  lockedMeal,
  changeCount,
  range,
  change,
  back,
}: {
  catalog: Catalog;
  counts: Record<string, number>;
  lockedMeal?: string;
  changeCount: (id: string, n: number) => void;
  range: DateRange;
  change: (range: DateRange) => void;
  back: () => void;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const result = shopping(catalog, range, counts);
  const list = result.ok ? result.value : null;
  const markdown = list ? shoppingMarkdown(list) : "";
  const file = "shopping-" + range.from + "_" + range.through;
  function field(which: keyof DateRange, value: string) {
    setCopy("idle");
    change({ ...range, [which]: value });
  }
  return (
    <main className="planner">
      <button className="back" onClick={back} data-testid="back-week">
        ‹ 週間献立
      </button>
      <h1>買い物リスト</h1>
      <div className="range-fields">
        <label>
          開始日
          <input
            data-testid="from"
            type="date"
            value={range.from}
            onChange={(e) => field("from", e.target.value)}
          />
        </label>
        <label>
          終了日
          <input
            data-testid="through"
            type="date"
            value={range.through}
            onChange={(e) => field("through", e.target.value)}
          />
        </label>
      </div>
      {!list ? (
        <p role="alert" className="warning">
          日付と人数を確認してください。開始日は終了日以前を指定します。
        </p>
      ) : (
        <>
          {list.meals.length > 0 && (
            <details className="history">
              <summary>食事ごとの人数を変更</summary>
              {list.meals.map((m) => (
                <ServingsControl
                  key={m.mealId}
                  label={m.mealId
                    .replace("/dinner", " 夕食")
                    .replace("/lunch", " 昼食")
                    .replace("/breakfast", " 朝食")}
                  servings={m.servings}
                  locked={m.mealId === lockedMeal}
                  change={(n) => {
                    setCopy("idle");
                    changeCount(m.mealId, n);
                  }}
                />
              ))}
            </details>
          )}
          <h2>
            材料の目安 <small>{list.meals.length}食分</small>
          </h2>
          {list.meals.length === 0 ? (
            <p>この期間に登録された食事はありません。</p>
          ) : (
            <p className="hint">
              買う量の目安です。きゅうりなど、実測に対応した食材は調理プレビューで重さを入力できます。
            </p>
          )}
          <dl className="shopping-rows">
            {list.items.map((i) => (
              <div
                key={JSON.stringify([i.key, i.unit])}
                data-testid="shopping-row"
              >
                <dt>{i.name}</dt>
                <dd>
                  {i.amount} <span>{unitNames[i.unit] ?? i.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="export-actions">
            <button
              data-testid="copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(markdown);
                  setCopy("copied");
                } catch {
                  setCopy("manual");
                }
              }}
            >
              リストをコピー
            </button>
            <button
              data-testid="download-json"
              onClick={() =>
                download(shoppingJson(list), file + ".json", "application/json")
              }
            >
              JSONを保存
            </button>
            <button
              data-testid="download-md"
              onClick={() =>
                download(markdown, file + ".md", "text/markdown;charset=utf-8")
              }
            >
              Markdownを保存
            </button>
          </div>
          {copy === "copied" && (
            <p role="status">買い物リストをコピーしました。</p>
          )}
          {copy === "manual" && (
            <label>
              コピーできませんでした。選択してコピーできます。
              <textarea
                data-testid="manual-copy"
                readOnly
                value={markdown}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}
        </>
      )}
    </main>
  );
}
