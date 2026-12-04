import { compileMeal, makeCatalog } from "../../src/compiler";
import { loadInputs } from "../../scripts/catalog";
import { initialSession } from "../../src/runtime";
export const multiId = "2026-12-08/dinner";
export function catalog() {
  return makeCatalog(loadInputs("data", true), "u3-fixture");
}
export function meal(servings = 2, id = multiId) {
  const result = compileMeal(catalog(), id, servings);
  if (!result.ok) throw Error(result.errors[0].reason);
  return result.value;
}
export function session() {
  return initialSession(meal(), "multi", 0);
}
