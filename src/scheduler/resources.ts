import { equipmentNames } from "../domain/equipment";
import type { CompiledDish, CompiledMeal, Step } from "../domain/types";
import type { Progress } from "../runtime/types";

type Counts = Record<string, number>;
function maximum(base: Counts, steps: Step[]) {
  const result = { ...base };
  for (const step of steps)
    for (const [id, n] of Object.entries(step.resources))
      result[id] = Math.max(result[id] ?? 0, n);
  return result;
}
export function begun(d: CompiledDish, p: Progress) {
  return (
    d.steps.some(
      (s) => p.steps[s.id].state !== "pending" || p.hold?.stepId === s.id,
    ) && d.steps.some((s) => p.steps[s.id].state !== "done")
  );
}
export function resourceConflict(
  meal: CompiledMeal,
  p: Progress,
  candidate: Step,
): string | undefined {
  const inUse = meal.dishes.filter(
    (d) => d.dishId === candidate.dishId || begun(d, p),
  );
  const occupancy = inUse.map((d) =>
    maximum(
      d.exclusiveResources,
      d.steps.filter(
        (s) =>
          s.id === candidate.id ||
          ["waiting", "active"].includes(p.steps[s.id].state),
      ),
    ),
  );
  for (const [i, counts] of occupancy.entries()) {
    for (const id of Object.keys(counts)) {
      const total = occupancy.reduce((n, v) => n + (v[id] ?? 0), 0);
      if (total > (meal.kitchen.resources[id] ?? 0)) {
        const owner = inUse.find(
          (d, j) => d.dishId !== candidate.dishId && occupancy[j][id],
        );
        return (
          (owner?.name ?? inUse[i].name) +
          "が使用する器具 " +
          (equipmentNames[id] ?? id) +
          " が " +
          (total - (meal.kitchen.resources[id] ?? 0)) +
          " 個不足しています"
        );
      }
    }
  }
  // Check for a sequence in which owners can finish and release their exclusive equipment.
  const remaining = [...inUse];
  while (remaining.length) {
    const i = remaining.findIndex((d) => {
      const peak = maximum(
        d.exclusiveResources,
        d.steps.filter(
          (s) => p.steps[s.id].state !== "done" || s.id === candidate.id,
        ),
      );
      return Object.entries(peak).every(
        ([id, n]) =>
          remaining.reduce(
            (sum, other) =>
              sum + (other === d ? 0 : (other.exclusiveResources[id] ?? 0)),
            n,
          ) <= (meal.kitchen.resources[id] ?? 0),
      );
    });
    if (i < 0)
      return (
        remaining
          .map(
            (d) =>
              d.name +
              "（" +
              Object.keys(d.exclusiveResources)
                .map((id) => equipmentNames[id] ?? id)
                .join("・") +
              "）",
          )
          .join("と") + "が互いの器具を待つため、先の料理の完了を待ちます"
      );
    remaining.splice(i, 1);
  }
}
export function capacityProblem(meal: CompiledMeal) {
  for (const d of meal.dishes) {
    for (const [id, n] of Object.entries(
      maximum(d.exclusiveResources, d.steps),
    )) {
      const missing = n - (meal.kitchen.resources[id] ?? 0);
      if (missing > 0)
        return (
          d.name +
          "の器具 " +
          (equipmentNames[id] ?? id) +
          " が " +
          missing +
          " 個不足しています"
        );
    }
  }
}
