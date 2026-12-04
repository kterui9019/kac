import { expect, it } from "vitest";
import { makeCatalog } from "../../src/compiler";
import { sampleMeal } from "../u2/fixture";
import { meal, catalog } from "./fixture";
it("料理ごとに依存関係を閉じ、同名の塩を別の工程に結び付ける", () => {
  const m = meal();
  expect(m.dishes.map((d) => d.role)).toEqual(["side", "main"]);
  expect(new Set(m.steps.map((s) => s.id)).size).toBe(m.steps.length);
  for (const d of m.dishes) {
    expect(d.steps[0].dependsOn).toEqual([]);
    expect(
      d.steps
        .slice(1)
        .every((s) => s.dependsOn.every((id) => id.startsWith(d.dishId + "/"))),
    ).toBe(true);
    expect(d.portions.some((i) => i.id === "salt")).toBe(true);
  }
});
it("人数変更では材料だけを換算し、加熱設定と所要時間を保持する", () => {
  const two = meal(),
    four = meal(4);
  expect(four.portions.map((p) => p.amount)).toEqual(
    two.portions.map((p) => p.amount * 2),
  );
  const heat = (m: typeof two) => m.steps.find((s) => s.action === "heat")!;
  expect(heat(four).timerSeconds).toBe(heat(two).timerSeconds);
  expect(heat(four).instruction).toContain("中火");
  expect(four.warnings.map((w) => w.recipeId)).toEqual(["tofu-steak"]);
});
it("調理できない単品の名前・設備・不足数を示す", () => {
  const defs = catalog().definitions;
  defs.kitchen.resources.pan = 0;
  expect(() => makeCatalog(defs, "test")).toThrow(/木綿豆腐.*pan.*1 個不足/);
});
it("登録済みの1品献立のIDと工程を保つ", () => {
  const m = sampleMeal();
  expect(m.dishes.length).toBe(1);
  expect(m.steps).toHaveLength(7);
});
