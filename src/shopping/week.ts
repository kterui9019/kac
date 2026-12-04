import type { Catalog } from "../domain/types";
import { weekStart } from "../domain/calendar";
import type { Meal } from "../domain/schema";

export function localDate(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export { addDays, weekStart } from "../domain/calendar";
export function weeklyMeals(catalog: Catalog): Meal[] {
  return catalog.definitions["meal-plans"]
    .flatMap((p) => p.meals)
    .filter((m) => m.slot === "dinner")
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
export function initialWeek(meals: Meal[], today: string) {
  const current = weekStart(today);
  const starts = [...new Set(meals.map((m) => weekStart(m.date)))].sort();
  return starts.reduce(
    (best, day) =>
      Math.abs(Date.parse(day) - Date.parse(current)) <
      Math.abs(Date.parse(best) - Date.parse(current))
        ? day
        : best,
    starts[0] ?? current,
  );
}
