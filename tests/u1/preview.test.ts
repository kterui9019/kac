import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import { fixture } from "./fixture";
import { makeCatalog } from "../../src/compiler";
import { Preview } from "../../src/app/preview";
const html = (d = fixture(), servings = 2) =>
  renderToStaticMarkup(
    createElement(Preview, { catalog: makeCatalog(d, "revision"), servings }),
  );
it("端数の量と料理名を初期HTMLに含む", () => {
  expect(html(fixture(), 3)).toContain("きゅうりの塩レモン和え");
  expect(html(fixture(), 3)).toContain("366");
});
it("対象のない献立を区別する", () => {
  const d = fixture();
  d["meal-plans"] = [];
  expect(html(d)).toContain("献立がありません");
});
it("不正人数では手順を出さない", () =>
  expect(html(fixture(), 0)).toContain("調理内容を表示できません"));
it("人数超過の理由を表示する", () =>
  expect(html(fixture(), 5)).toContain("2〜4人分"));
it("2品目だけの人数警告を先頭料理に表示しない", () => {
  const d = fixture();
  d.recipes.push({
    ...d.recipes[0],
    id: "other",
    name: "別の料理",
    maxServings: 2,
  });
  d["meal-plans"][0].meals[0].dishes.push({ recipe: "other", role: "side" });
  expect(html(d, 4)).toContain("別の料理は2〜2人分");
  expect(html(d, 4)).not.toContain("きゅうりの塩レモン和えは2〜4人分");
  expect(html(d, 5)).toContain("2〜4人分");
});
it("機器設定と完了条件を残す", () => {
  const d = fixture();
  const step = d.recipes[0].bindings.finish[0];
  step.action = "heat";
  d.playbooks[0].phases[2].allowedActions!.push("heat");
  step.appliance = { resource: "bistro", setting: "レシピ指定の設定" };
  step.completion = "仕上がりを確認";
  const result = html(d);
  expect(result).toContain("レシピ指定の設定");
  expect(result).toContain("仕上がりを確認");
});
