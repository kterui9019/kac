import { ingredientGroups, mealIdOf } from "../compiler";
import type { Catalog } from "../domain/types";
import type { Portion } from "../domain/schema";

export type DateRange = { from: string; through: string };
export type ShoppingItem = {
  key: string;
  name: string;
  unit: Portion["unit"];
  amount: number;
};
export type ShoppingList = DateRange & {
  schemaVersion: 1;
  catalogRevision: string;
  meals: { mealId: string; servings: number }[];
  items: ShoppingItem[];
};
type Result =
  | { ok: true; value: ShoppingList }
  | {
      ok: false;
      error: { code: "invalidRange" | "invalidServings"; mealId?: string };
    };
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function validDate(s: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const millis = Date.parse(s);
  return (
    Number.isFinite(millis) && new Date(millis).toISOString().slice(0, 10) === s
  );
}
// Keep recipe decimals and serving ratios exact until every share has been added.
type Ratio = { n: bigint; d: bigint };
function reduce(n: bigint, d: bigint): Ratio {
  let a = n,
    b = d;
  while (b !== 0n) [a, b] = [b, a % b];
  return { n: n / a, d: d / a };
}
function share(amount: number, servings: number, base: number) {
  const [mantissa, exp = "0"] = String(amount).split("e");
  const [whole, part = ""] = mantissa.split(".");
  const power = Number(exp) - part.length;
  return reduce(
    BigInt(whole + part) * BigInt(servings) * 10n ** BigInt(Math.max(0, power)),
    BigInt(base) * 10n ** BigInt(Math.max(0, -power)),
  );
}
function toNumber({ n, d }: Ratio) {
  // Scale by a power of ten before division, including subnormal ingredient weights.
  const exponent = n.toString().length - d.toString().length;
  const precision = 19 - exponent;
  const digits =
    (n * 10n ** BigInt(Math.max(0, precision))) /
    (d * 10n ** BigInt(Math.max(0, -precision)));
  const value = Number(digits.toString() + "e" + String(-precision));
  if (!Number.isFinite(value) || value <= 0)
    throw Error("集計できない分量です");
  return value;
}

export function shopping(
  catalog: Catalog,
  range: DateRange,
  servingsByMeal: Record<string, number> = {},
): Result {
  if (
    !validDate(range.from) ||
    !validDate(range.through) ||
    range.from > range.through
  )
    return { ok: false, error: { code: "invalidRange" } };
  const entries = catalog.definitions["meal-plans"].flatMap((p) => p.meals);
  const ids = new Set(entries.map(mealIdOf));
  for (const [mealId, n] of Object.entries(servingsByMeal)) {
    if (!ids.has(mealId) || !Number.isSafeInteger(n) || n <= 0)
      return { ok: false, error: { code: "invalidServings", mealId } };
  }
  const slots = ["breakfast", "lunch", "dinner"];
  const selected = entries
    .filter((m) => m.date >= range.from && m.date <= range.through)
    .sort(
      (a, b) =>
        order(a.date, b.date) || slots.indexOf(a.slot) - slots.indexOf(b.slot),
    );
  const list: ShoppingList = {
    schemaVersion: 1,
    catalogRevision: catalog.catalogRevision,
    ...range,
    meals: [],
    items: [],
  };
  const totals = new Map<
    string,
    { key: string; name: string; unit: Portion["unit"]; sum: Ratio }
  >();
  for (const meal of selected) {
    const mealId = mealIdOf(meal),
      servings = servingsByMeal[mealId] ?? meal.servings;
    list.meals.push({ mealId, servings });
    for (const dish of meal.dishes) {
      const recipe = catalog.definitions.recipes.find(
        (r) => r.id === dish.recipe,
      );
      if (!recipe) throw Error("未定義のレシピ: " + dish.recipe);
      for (const group of ingredientGroups(catalog.definitions, recipe)) {
        for (const i of group.ingredients) {
          const key = i.key ?? i.name,
            index = JSON.stringify([key, i.unit]);
          const add = share(i.amount, servings, group.baseServings);
          const prior = totals.get(index);
          if (prior)
            prior.sum = reduce(
              prior.sum.n * add.d + add.n * prior.sum.d,
              prior.sum.d * add.d,
            );
          else totals.set(index, { key, name: i.name, unit: i.unit, sum: add });
        }
      }
    }
  }
  list.items = [...totals.values()]
    .sort((a, b) => order(a.key, b.key) || order(a.unit, b.unit))
    .map(({ key, name, unit, sum }) => ({
      key,
      name,
      unit,
      amount: toNumber(sum),
    }));
  return { ok: true, value: list };
}
