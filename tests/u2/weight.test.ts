import { expect, it } from "vitest";
import { compileMeal, makeCatalog } from "../../src/compiler";
import { sampleMeal } from "./fixture";
import { calculateWeight } from "../../src/runtime/weight";
import { fixture, mealId } from "../u1/fixture";

it("予定量と実測量を区別し、1品の連動調味料だけを換算する", () => {
  const meal = sampleMeal(),
    dish = meal.dishes[0];
  expect(calculateWeight(dish, "cucumber", { kind: "planned" })).toEqual({
    kind: "planned",
    amounts: { cucumber: 244, lemon: 4, salt: 2 },
  });
  expect(
    calculateWeight(dish, "cucumber", { kind: "measured", grams: 305 }),
  ).toEqual({
    kind: "measured",
    amounts: { cucumber: 305, lemon: 5, salt: 2.5 },
  });
  expect(dish.portions.map((p) => p.amount)).toEqual([244, 4, 2]);
  expect(
    calculateWeight(sampleMeal(4).dishes[0], "cucumber", {
      kind: "measured",
      grams: 305,
    }).amounts.salt,
  ).toBe(2.5);
});
it.each([0, -1, Number.NaN, Infinity, Number.MIN_VALUE])(
  "不正または換算不能な重さ %s を拒む",
  (grams) => {
    expect(() =>
      calculateWeight(sampleMeal().dishes[0], "cucumber", {
        kind: "measured",
        grams,
      }),
    ).toThrow();
  },
);
it("実測未対応の古い定義と調整対象外の材料を区別する", () => {
  const d = fixture();
  delete d.recipes[0].weightAdjustment;
  const result = compileMeal(makeCatalog(d, "old"), mealId, 2);
  expect(result.ok).toBe(true);
  expect(() =>
    calculateWeight(sampleMeal().dishes[0], "salt", { kind: "planned" }),
  ).toThrow();
});
it.each([
  ["lemon", "salt", "salt"],
  ["missing", "salt"],
  ["cucumber", "salt"],
])("不整合な調整対象を拒む", (...ids) => {
  const d = fixture();
  d.recipes[0].weightAdjustment!.scaledIngredientIds = ids;
  expect(() => makeCatalog(d, "rev")).toThrow();
});
it("g以外の材料と投入順が逆の指定を拒む", () => {
  const d = fixture();
  d.flavors[0].ingredients[0].unit = "ml";
  expect(() => makeCatalog(d, "rev")).toThrow();
  const e = fixture();
  e.recipes[0].weightAdjustment = {
    sourceIngredientId: "salt",
    scaledIngredientIds: ["cucumber"],
  };
  expect(() => makeCatalog(e, "rev")).toThrow("後");
});
