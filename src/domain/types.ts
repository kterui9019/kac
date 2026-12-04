import type { Binding, Definitions, Meal, Portion, Recipe } from "./schema";
import type { Diagnostic } from "./diagnostic";
export type Catalog = {
  schemaVersion: 1;
  catalogRevision: string;
  definitions: Definitions;
};
export type Step = Binding & {
  dishId: string;
  phaseId: string;
  ingredients: Portion[];
  resources: Record<string, number>;
  dependsOn: string[];
};
export type CompiledDish = {
  dishId: string;
  recipeId: string;
  name: string;
  role: Meal["dishes"][number]["role"];
  playbook: string;
  weightAdjustment?: Recipe["weightAdjustment"];
  exclusiveResources: Record<string, number>;
  portions: Portion[];
  steps: Step[];
};
export type Warning = {
  code: "servingsOutOfRange";
  recipeId: string;
  requested: number;
  min: number;
  max: number;
};
export type CompiledMeal = {
  mealId: string;
  date: string;
  slot: Meal["slot"];
  servings: number;
  catalogRevision: string;
  dishes: CompiledDish[];
  steps: Step[];
  portions: Portion[];
  kitchen: Definitions["kitchen"];
  policy: Definitions["policy"];
  warnings: Warning[];
};
export type Result<T> =
  { ok: true; value: T } | { ok: false; errors: Diagnostic[] };
