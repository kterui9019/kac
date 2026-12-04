import { compileMeal, mealIdOf } from "../compiler";
import type { Catalog } from "../domain/types";
import { MealPreview } from "./meal-preview";

export function Preview({
  servings,
  mealId,
  catalog,
  browse,
  onEnter,
}: {
  browse?: () => void;
  onEnter?: () => void;
  servings?: number;
  mealId?: string;
  catalog: Catalog;
}) {
  const meals = catalog.definitions["meal-plans"].flatMap((p) => p.meals);
  const entry = mealId ? meals.find((m) => mealIdOf(m) === mealId) : meals[0];
  if (!entry)
    return (
      <main>
        <h1>献立がありません</h1>
        <p>このカタログに登録された食事はありません。</p>
      </main>
    );
  const result = compileMeal(
    catalog,
    mealIdOf(entry),
    servings ?? entry.servings,
  );
  if (!result.ok)
    return (
      <main>
        <h1>調理内容を表示できません</h1>
        <p>{result.errors.map((d) => d.reason).join("、")}</p>
      </main>
    );
  return (
    <MealPreview
      key={JSON.stringify([
        result.value.catalogRevision,
        result.value.mealId,
        result.value.servings,
      ])}
      meal={result.value}
      browse={browse}
      onEnter={onEnter}
    />
  );
}
