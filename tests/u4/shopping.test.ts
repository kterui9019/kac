import { expect, it } from "vitest";
import { makeCatalog } from "../../src/compiler";
import { fixture, mealId } from "../u1/fixture";
import { loadInputs } from "../../scripts/catalog";
import { shopping } from "../../src/shopping";
const c = () => makeCatalog(fixture(), "v1");
const range = { from: "2026-12-07", through: "2026-12-07" };
function collect(catalog = c(), counts: Record<string, number> = {}) {
  const r = shopping(catalog, range, counts);
  if (!r.ok) throw Error(r.error.code);
  return r.value;
}
it("1日だけでも両端を含み、実測前の予定量を人数換算する", () => {
  const a = collect(c(), { [mealId]: 4 });
  expect(a.meals).toEqual([{ mealId, servings: 4 }]);
  expect(a.items.map((i) => i.amount).sort((a, b) => a - b)).toEqual([
    4, 8, 488,
  ]);
  expect(a.catalogRevision).toBe("v1");
});
it("原料とFlavorはそれぞれ一度。Flavor基準人数は独立", () => {
  const k = c();
  k.definitions.flavors[0].baseServings = 4;
  expect(collect(k).items.find((i) => i.name === "塩")?.amount).toBe(1);
});
it("無効期間・非実在日を拒否し該当食なしは空の週", () => {
  for (const from of ["2026-12-08", "2026-02-30", "wrong"])
    expect(shopping(c(), { ...range, from }).ok).toBe(false);
  expect(
    shopping(c(), { from: "2026-01-01", through: "2026-01-31" }),
  ).toMatchObject({ value: { items: [], meals: [] } });
});
it("0、端数、未知の食事の人数を拒否", () => {
  for (const n of [0, -1, 1.2, Infinity, Number.MAX_SAFE_INTEGER + 1])
    expect(shopping(c(), range, { [mealId]: n })).toMatchObject({
      error: { code: "invalidServings", mealId },
    });
  expect(shopping(c(), range, { typo: 2 }).ok).toBe(false);
});
it("明示キーと単位だけで集め、最初の名称を採用", () => {
  const k = c();
  const [x, y] = k.definitions.flavors[0].ingredients;
  Object.assign(x, { key: "same", amount: 0.1 });
  Object.assign(y, { key: "same", amount: 0.2 });
  expect(collect(k).items).toContainEqual({
    key: "same",
    name: x.name,
    amount: 0.3,
    unit: "g",
  });
  y.unit = "ml";
  expect(collect(k).items.filter((i) => i.key === "same")).toHaveLength(2);
});
it("名称は完全一致で、人数比の端数は合算後に丸める", () => {
  const k = c();
  k.definitions.flavors[0].baseServings = 3;
  const [x, y] = k.definitions.flavors[0].ingredients;
  Object.assign(x, { amount: 1, name: "塩" });
  Object.assign(y, { amount: 2, name: "塩" });
  expect(collect(k).items.find((i) => i.name === "塩")?.amount).toBe(2);
  x.name = "天然塩";
  expect(collect(k).items).toHaveLength(3);
});
it("サンプル14品を1秒以内に集計する", () => {
  const k = makeCatalog(loadInputs("data", true), "v");
  const start = performance.now();
  const result = shopping(k, { ...range, through: "2026-12-13" });
  expect(performance.now() - start).toBeLessThan(1000);
  expect(result).toMatchObject({
    ok: true,
    value: { meals: expect.any(Array) },
  });
  if (result.ok) expect(result.value.meals).toHaveLength(7);
});
