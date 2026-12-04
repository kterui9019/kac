import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WeeklyPlan } from "../../src/app/weekly-plan";
import { ShoppingView } from "../../src/app/shopping-view";
import { loadInputs } from "../../scripts/catalog";
import { makeCatalog } from "../../src/compiler";
const catalog = makeCatalog(loadInputs("data", true), "abc");
import { shoppingJson, shoppingMarkdown } from "../../src/shopping/format";
import type { ShoppingList } from "../../src/shopping";
const l: ShoppingList = {
  schemaVersion: 1,
  catalogRevision: "abc123",
  from: "2026-12-07",
  through: "2026-12-08",
  meals: [{ mealId: "2026-12-07/dinner", servings: 4 }],
  items: [{ name: "レモン", key: "lemon", unit: "tbsp", amount: 1.25 }],
};
it("JSONを情報の欠落なく復元する", () =>
  expect(JSON.parse(shoppingJson(l))).toEqual(l));
it("日付・人数・リビジョンをMarkdownに含む", () => {
  const md = shoppingMarkdown(l);
  for (const s of [l.from, l.through, l.meals[0].mealId, "4人分", "abc123"])
    expect(md).toContain(s);
});
it("小数と元単位を人向けに表示", () =>
  expect(shoppingMarkdown(l)).toContain("1.25 大さじ"));
it("未登録期間でも両形式が読める", () => {
  const e = { ...l, items: [], meals: [] };
  expect(shoppingMarkdown(e)).toContain("対象の食事はありません");
  expect(JSON.parse(shoppingJson(e)).items).toEqual([]);
});
it("材料名の表区切り・改行をエスケープ", () =>
  expect(
    shoppingMarkdown({
      ...l,
      items: [{ ...l.items[0], name: "塩|こしょう\n風味" }],
    }),
  ).toContain("塩\\|こしょう 風味"));
it("同一入力で時刻に依らず同じバイト列", () => {
  expect(shoppingMarkdown(structuredClone(l))).toBe(shoppingMarkdown(l));
  expect(shoppingJson(l)).toMatch(/\n$/);
});
it("サーバーで週の7日と選択日の人数操作を描画できる", () => {
  const html = renderToStaticMarkup(createElement(WeeklyPlan, { catalog }));
  expect(html.match(/class="day-row"/g)).toHaveLength(7);
  for (const label of [
    "人数を増やす",
    "人数を減らす",
    "材料と手順を確認",
    "買い物リスト",
  ])
    expect(html).toContain(label);
});
it("初期表示・空・無効な期間ごとに取得手段を選ぶ", () => {
  const html = (from: string, through: string) =>
    renderToStaticMarkup(
      createElement(ShoppingView, {
        catalog,
        counts: {},
        changeCount: () => {},
        range: { from, through },
        change: () => {},
        back: () => {},
      }),
    );
  expect(html("2026-12-07", "2026-12-13")).toContain("買う量の目安");
  expect(html("2026-01-01", "2026-01-02")).toContain(
    "この期間に登録された食事はありません",
  );
  expect(html("2026-12-13", "2026-12-07")).not.toContain("download-json");
});
