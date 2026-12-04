import { readFileSync } from "node:fs";
import {
  readDefinition,
  type Group,
  type Definitions,
} from "../../src/domain/schema";
export function fixture(): Definitions {
  function get<G extends Group>(group: G, relative: string) {
    const path = "data/" + relative + ".yaml";
    return readDefinition(group, readFileSync(path, "utf8"), path);
  }
  const plan = get("meal-plans", "meal-plans/2026-W50");
  plan.meals = [
    { ...plan.meals[0], dishes: [{ recipe: "lemon-cucumber", role: "side" }] },
  ];
  return {
    playbooks: [get("playbooks", "playbooks/assemble")],
    flavors: [get("flavors", "flavors/salt-lemon")],
    recipes: [get("recipes", "recipes/lemon-cucumber")],
    "meal-plans": [plan],
    kitchen: get("kitchen", "kitchen"),
    policy: get("policy", "policy"),
  };
}
export const mealId = "2026-12-07/dinner";
