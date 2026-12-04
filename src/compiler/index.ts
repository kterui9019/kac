import { isoWeek } from "../domain/calendar";
import { equipmentNames } from "../domain/equipment";
import type {
  Binding,
  Definitions,
  Meal,
  Portion,
  Recipe,
} from "../domain/schema";
import { applianceProblem } from "../domain/schema";
import {
  atDefinition,
  definitionError,
  DefinitionError,
} from "../domain/diagnostic";
import type {
  Catalog,
  CompiledDish,
  CompiledMeal,
  Result,
  Step,
  Warning,
} from "../domain/types";

function unique(values: string[], what: string) {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v))
      throw definitionError("duplicateId", v, what + " が重複しています: " + v);
    seen.add(v);
  }
}
function resolve<T extends { id: string }>(
  items: T[],
  id: string,
  label: string,
): T {
  const item = items.find((x) => x.id === id);
  if (!item)
    throw definitionError(
      "unknownReference",
      id,
      label + " が見つかりません: " + id,
    );
  return item;
}
function checkResources(
  required: Record<string, number>,
  kitchen: Definitions["kitchen"],
  dishName: string,
) {
  for (const [id, n] of Object.entries(required))
    if (n > (kitchen.resources[id] ?? 0))
      throw new Error(
        `${dishName}の器具不足: ${equipmentNames[id] ?? id} (${id}) は ${n} 個必要です（${n - (kitchen.resources[id] ?? 0)} 個不足）`,
      );
}
function portion(i: Portion, servings: number, base: number): Portion {
  const amount = (i.amount * servings) / base;
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("換算できない分量: " + i.id);
  return { ...i, amount };
}

function verifyDependencies(steps: Step[]) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const visited = new Set<string>(),
    visiting = new Set<string>();
  function visit(id: string) {
    if (visited.has(id)) return;
    if (visiting.has(id)) throw new Error("工程依存の循環: " + id);
    const s = byId.get(id);
    if (!s) throw new Error("参照先の工程がありません: " + id);
    visiting.add(id);
    s.dependsOn.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }
  steps.forEach((s) => visit(s.id));
}

export function ingredientGroups(defs: Definitions, recipe: Recipe) {
  const flavor = recipe.flavor
    ? resolve(defs.flavors, recipe.flavor, "味付け")
    : undefined;
  return flavor ? [recipe, flavor] : [recipe];
}

function compileDish(
  defs: Definitions,
  recipe: Recipe,
  dishId: string,
  role: CompiledDish["role"],
  servings: number,
): CompiledDish {
  const book = resolve(defs.playbooks, recipe.playbook, "プレイブック");
  const flavor = recipe.flavor
    ? resolve(defs.flavors, recipe.flavor, "味付け")
    : undefined;
  const flavorPhases = book.phases.filter((p) => p.source === "flavor");
  if (flavorPhases.length !== Number(Boolean(flavor)))
    throw new Error("味付けと展開フェーズが一致しません");
  const sections = new Set(
    book.phases.filter((p) => p.source === "recipe").map((p) => p.id),
  );
  for (const key of Object.keys(recipe.bindings))
    if (!sections.has(key))
      throw new Error("未知または味付け用の binding: " + key);
  const portions = ingredientGroups(defs, recipe).flatMap((group) =>
    group.ingredients.map((i) => portion(i, servings, group.baseServings)),
  );
  unique([...portions.map((i) => i.id), "sauce"], "材料ID");
  const all = new Map(portions.map((i) => [i.id, i]));
  const prepared = new Set<string>();
  const steps: Step[] = [];
  checkResources(recipe.exclusiveResources, defs.kitchen, recipe.name);
  const full = (id: string) => dishId + "/" + id;
  function append(binding: Binding, phaseId: string, makesSauce = false) {
    const local = binding.id;
    const issue = applianceProblem(binding, recipe.exclusiveResources);
    if (issue) throw definitionError("invalidAppliance", local, issue);
    const ingredients: Portion[] = [];
    for (const id of binding.uses ?? []) {
      if (!prepared.has(id))
        throw new Error(local + " 準備前または未定義の uses: " + id);
      if (all.has(id)) ingredients.push(all.get(id)!);
    }
    for (const id of binding.take ?? []) {
      const item = all.get(id);
      if (!item) throw new Error(local + " 未定義の take: " + id);
      if (prepared.has(id)) throw new Error(local + " 重複take: " + id);
      prepared.add(id);
      ingredients.push(item);
    }
    if (makesSauce) prepared.add("sauce");
    const resources = { ...binding.resources };
    if (binding.appliance)
      resources[binding.appliance.resource] = Math.max(
        1,
        resources[binding.appliance.resource] ?? 0,
      );
    checkResources(resources, defs.kitchen, recipe.name);
    const previous = steps.at(-1)?.id;
    steps.push({
      ...binding,
      id: full(local),
      dishId,
      phaseId,
      resources,
      ingredients,
      dependsOn: [
        ...new Set([
          ...(previous ? [previous] : []),
          ...(binding.dependsOn ?? []).map(full),
        ]),
      ],
    });
  }
  for (const phase of book.phases) {
    if (phase.source === "flavor" && flavor) {
      if (
        phase.allowedActions &&
        (!phase.allowedActions.includes("measure") ||
          !phase.allowedActions.includes("mix"))
      )
        throw definitionError(
          "forbiddenAction",
          phase.id,
          "味付けフェーズは計量 measure と混合 mix を許可する必要があります",
          sourcePath(defs, "playbooks", book),
        );
      for (const i of flavor.ingredients)
        append(
          {
            id: "measure-" + i.id,
            action: "measure",
            mode: "active",
            instruction: i.name + "をボウルに入れる",
            take: [i.id],
            estimatedSeconds: 20,
          },
          phase.id,
        );
      append(
        {
          id: "mix-sauce",
          action: "mix",
          mode: "active",
          instruction: flavor.name + "の調味料を混ぜる",
          uses: flavor.ingredients.map((i) => i.id),
          estimatedSeconds: 20,
        },
        phase.id,
        true,
      );
    } else {
      const bindings = recipe.bindings[phase.id];
      if (!bindings?.length)
        throw new Error("フェーズの工程がありません: " + phase.id);
      for (const b of bindings) {
        if (!phase.allowedActions?.includes(b.action))
          throw new Error(b.id + " 禁止された操作: " + b.action);
        append(b, phase.id);
      }
    }
  }
  unique(
    steps.map((s) => s.id),
    "工程ID",
  );
  verifyDependencies(steps);
  for (const i of portions)
    if (!prepared.has(i.id)) throw new Error("未使用の材料: " + i.id);
  const adjustment = recipe.weightAdjustment;
  if (adjustment) {
    const ids = [
      adjustment.sourceIngredientId,
      ...adjustment.scaledIngredientIds,
    ];
    unique(ids, "重量調整の材料");
    for (const id of ids)
      if (all.get(id)?.unit !== "g")
        throw new Error("重量調整にはg単位の材料が必要です: " + id);
    const takeIndex = (id: string) =>
      steps.findIndex((s) => s.take?.includes(id));
    if (
      adjustment.scaledIngredientIds.some(
        (id) => takeIndex(id) <= takeIndex(adjustment.sourceIngredientId),
      )
    )
      throw new Error("重量を確定する工程の後に連動する材料を入れてください");
  }
  return {
    dishId,
    recipeId: recipe.id,
    name: recipe.name,
    role,
    playbook: book.name,
    ...(adjustment && { weightAdjustment: adjustment }),
    exclusiveResources: { ...recipe.exclusiveResources },
    portions,
    steps,
  };
}

export const mealIdOf = (meal: Meal) => meal.date + "/" + meal.slot;
type SourceGroup = keyof NonNullable<Definitions["sourcePaths"]>;
type SourceDefinition = Definitions[SourceGroup][number];
function sourcePath(
  defs: Definitions,
  group: SourceGroup,
  entry: SourceDefinition,
  index?: number,
): string {
  const entries: SourceDefinition[] = defs[group];
  return (
    defs.sourcePaths?.[group]?.[index ?? entries.indexOf(entry)] ??
    group + "/" + ("id" in entry ? entry.id : entry.week) + ".yaml"
  );
}
export function compileMeal(
  catalog: Catalog,
  mealId: string,
  servings: number,
): Result<CompiledMeal> {
  const defs = catalog.definitions;
  const plan = defs["meal-plans"].find((p) =>
    p.meals.some((m) => mealIdOf(m) === mealId),
  );
  const planPath = plan ? sourcePath(defs, "meal-plans", plan) : "meal-plans/";
  try {
    const meal = plan?.meals.find((m) => mealIdOf(m) === mealId);
    if (!meal)
      throw definitionError("unknownReference", mealId, "献立が見つかりません");
    if (!Number.isSafeInteger(servings) || servings < 1)
      throw definitionError(
        "invalidServings",
        mealId,
        "人数は正の整数を指定してください",
      );
    const warnings: Warning[] = [];
    const dishes = meal.dishes.map((entry, index) => {
      const recipe = resolve(defs.recipes, entry.recipe, "料理");
      const min = recipe.minServings ?? recipe.baseServings,
        max = recipe.maxServings ?? recipe.baseServings;
      if (servings < min || servings > max)
        warnings.push({
          code: "servingsOutOfRange",
          recipeId: recipe.id,
          requested: servings,
          min,
          max,
        });
      try {
        return compileDish(
          defs,
          recipe,
          mealId + "/" + index + "/" + recipe.id,
          entry.role,
          servings,
        );
      } catch (error) {
        throw atDefinition(
          error,
          sourcePath(defs, "recipes", recipe),
          recipe.id,
        );
      }
    });
    return {
      ok: true,
      value: {
        mealId,
        date: meal.date,
        slot: meal.slot,
        servings,
        catalogRevision: catalog.catalogRevision,
        dishes,
        steps: dishes.flatMap((d) => d.steps),
        portions: dishes.flatMap((d) => d.portions),
        kitchen: defs.kitchen,
        policy: defs.policy,
        warnings,
      },
    };
  } catch (error) {
    return {
      ok: false,
      errors: [atDefinition(error, planPath, mealId).diagnostic],
    };
  }
}

export function makeCatalog(
  definitions: Definitions,
  catalogRevision: string,
): Catalog {
  const mealIds = new Set<string>();
  for (const group of [
    "playbooks",
    "flavors",
    "recipes",
    "meal-plans",
  ] as const) {
    const seen = new Set<string>();
    definitions[group].forEach((entry, index) => {
      const id = "id" in entry ? entry.id : entry.week;
      const path = sourcePath(definitions, group, entry, index);
      if (seen.has(id))
        throw definitionError(
          "duplicateId",
          id,
          group + " のIDが重複しています",
          path,
        );
      seen.add(id);
      try {
        if ("phases" in entry)
          unique(
            entry.phases.map((p) => p.id),
            "フェーズ",
          );
        if ("ingredients" in entry)
          unique(
            entry.ingredients.map((p) => p.id),
            "材料",
          );
        if ("meals" in entry)
          for (const meal of entry.meals) {
            const mid = mealIdOf(meal);
            if (mealIds.has(mid))
              throw definitionError("duplicateId", mid, "献立が重複しています");
            if (isoWeek(meal.date) !== entry.week)
              throw definitionError(
                "invalidWeek",
                mid,
                "食事の日付が指定されたISO週に含まれません",
              );
            mealIds.add(mid);
          }
      } catch (error) {
        throw atDefinition(error, path, id);
      }
    });
  }
  for (const r of definitions.recipes) {
    try {
      compileDish(definitions, r, r.id, "main", r.baseServings);
    } catch (error) {
      throw atDefinition(error, sourcePath(definitions, "recipes", r), r.id);
    }
  }
  const catalog: Catalog = { schemaVersion: 1, catalogRevision, definitions };
  for (const plan of definitions["meal-plans"])
    for (const meal of plan.meals) {
      const result = compileMeal(catalog, mealIdOf(meal), meal.servings);
      if (!result.ok) throw new DefinitionError(result.errors[0]);
    }
  return catalog;
}
