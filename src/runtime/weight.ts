import type { CompiledDish } from "../domain/types";

export type WeightInput =
  { kind: "planned" } | { kind: "measured"; grams: number };
export type Measurement = {
  kind: WeightInput["kind"];
  amounts: Record<string, number>;
};

export function calculateWeight(
  dish: CompiledDish,
  ingredientId: string,
  input: WeightInput,
): Measurement {
  const adjustment = dish.weightAdjustment;
  if (!adjustment || adjustment.sourceIngredientId !== ingredientId)
    throw new Error("この材料には実測重量を指定できません");
  const source = dish.portions.find((p) => p.id === ingredientId)!;
  const grams = input.kind === "planned" ? source.amount : input.grams;
  const amounts: Record<string, number> = { [ingredientId]: grams };
  if (!Number.isFinite(grams) || grams <= 0)
    throw new Error("重さは0より大きいg数で入力してください");
  for (const id of adjustment.scaledIngredientIds) {
    const planned = dish.portions.find((p) => p.id === id)!;
    const adjusted = planned.amount * (grams / source.amount);
    if (!Number.isFinite(adjusted) || adjusted <= 0)
      throw new Error("この重さでは分量を計算できません");
    amounts[id] = adjusted;
  }
  return { kind: input.kind, amounts };
}
