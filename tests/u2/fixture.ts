import { compileMeal, makeCatalog } from "../../src/compiler";
import { fixture, mealId } from "../u1/fixture";
import { initialSession, transition } from "../../src/runtime";
import type { Operation, Session } from "../../src/runtime/types";

export function sampleMeal(servings = 2) {
  const result = compileMeal(
    makeCatalog(fixture(), "sample-rev"),
    mealId,
    servings,
  );
  if (!result.ok) throw new Error(result.errors[0].reason);
  return result.value;
}
export function setup() {
  const meal = sampleMeal(),
    session = initialSession(meal, "s", 0);
  return {
    session,
    meal,
    ids: meal.steps.map((s) => s.id),
    dishId: meal.dishes[0].dishId,
  };
}
export function run(s: Session, op: Operation, at = 1000) {
  const result = transition(
    s,
    { ...op, expectedVersion: s.version, sessionId: s.sessionId },
    at,
  );
  if (!result.ok) throw new Error(result.error.code);
  return result.value;
}
export function prepped() {
  const { session, ids, dishId } = setup();
  const weighed = run(session, {
    action: "weigh",
    dishId,
    ingredientId: "cucumber",
    input: { kind: "measured", grams: 305 },
  });
  return {
    s: run(weighed, {
      action: "perform",
      stepId: ids[0],
      confirmation: "切った",
    }),
    ids,
    dishId,
  };
}
export function waiting() {
  const prepared = prepped(),
    ids = prepared.ids;
  let s = prepared.s;
  for (const id of ids.slice(1, 5))
    s = run(s, { action: "perform", stepId: id, confirmation: "現物を確認" });
  return { s: run(s, { action: "startWait", stepId: ids[5] }), ids };
}
