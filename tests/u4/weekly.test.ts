import { expect, it } from "vitest";
import { loadInputs } from "../../scripts/catalog";
import { makeCatalog, compileMeal, mealIdOf } from "../../src/compiler";
import {
  weekStart,
  weeklyMeals,
  initialWeek,
  localDate,
  addDays,
} from "../../src/shopping/week";
const c = makeCatalog(loadInputs("data", true), "revision");
const meals = weeklyMeals(c).filter((m) => weekStart(m.date) === "2026-12-07");
it("7日とも主菜と副菜がある", () => {
  expect(meals.map((m) => m.date)).toEqual(
    Array.from({ length: 7 }, (_, i) => addDays("2026-12-07", i)),
  );
  for (const meal of meals)
    expect(meal.dishes.map((d) => d.role)).toEqual(
      expect.arrayContaining(["main", "side"]),
    );
});
it("焼く・蒸す・煮る・和えるを使い、和える手順を2品で共用", () => {
  const names = c.definitions.recipes.map((r) => r.playbook);
  expect(names).toEqual(
    expect.arrayContaining(["pan-fry", "steam", "simmer", "assemble"]),
  );
  expect(names.filter((n) => n === "assemble").length).toBeGreaterThanOrEqual(
    2,
  );
});
it("家電設定と加熱時間は4人でも同じで野菜は2倍", () => {
  function cook(n: number) {
    const r = compileMeal(c, mealIdOf(meals[2]), n);
    if (!r.ok) throw Error();
    return r.value.dishes.find((d) => d.recipeId === "steamed-carrot")!;
  }
  const a = cook(2),
    b = cook(4);
  expect(b.portions[0].amount).toBe(a.portions[0].amount * 2);
  const heat = (d: typeof a) => d.steps.find((s) => s.action === "heat")!;
  expect(heat(b).appliance?.setting).toMatch(/0241.*200mL/);
  expect(heat(b).estimatedSeconds).toBe(heat(a).estimatedSeconds);
  expect(heat(b).mode).toBe("active");
});
it("年末のISO週と現地の日付を扱う", () => {
  expect(weekStart("2027-01-01")).toBe("2026-12-28");
  expect(localDate(new Date(2026, 11, 4, 23))).toBe("2026-12-04");
});
it("サンプル外なら最寄り、同距離なら早い週を選ぶ", () => {
  expect(initialWeek(meals, "2026-12-04")).toBe("2026-12-07");
  expect(
    initialWeek([{ ...meals[0], date: "2026-12-21" }, meals[0]], "2026-12-14"),
  ).toBe("2026-12-07");
});
it("今日が入る週とデータがない場合", () => {
  expect(initialWeek(meals, "2026-12-13")).toBe("2026-12-07");
  expect(initialWeek([], "2026-12-28")).toBe("2026-12-28");
});
it("異なるISO週への混入を拒否して年の境界を許容する", () => {
  const defs = structuredClone(c.definitions);
  defs["meal-plans"][0].meals = [{ ...meals[0], date: "2027-01-01" }];
  expect(() => makeCatalog(defs, "v")).toThrow("ISO週");
  defs["meal-plans"][0].week = "2026-W53";
  expect(() => makeCatalog(defs, "v")).not.toThrow();
});
