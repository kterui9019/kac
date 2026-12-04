"use client";
import { useState } from "react";
import type { CompiledMeal, CompiledDish, Step } from "../domain/types";
import { calculateWeight, type Measurement } from "../runtime/weight";
import { CookingShell } from "./cooking-shell";
import { equipmentNames as labels, unitNames as units } from "./labels";

const actions: Record<Step["action"], string> = {
  prepare: "下準備",
  measure: "計量・投入",
  mix: "混ぜる",
  heat: "加熱",
  check: "確認",
  serve: "盛り付け",
  rest: "休ませる",
  clean: "洗浄",
};
const roles: Record<CompiledDish["role"], string> = {
  main: "主菜",
  side: "副菜",
  soup: "汁物",
};

export function MealPreview({
  meal,
  browse,
  onEnter,
}: {
  meal: CompiledMeal;
  browse?: () => void;
  onEnter?: () => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const measuredGrams: Record<string, number> = {};
  const measurements: Record<string, Measurement> = {};
  const errors: Record<string, string> = {};
  const adjustable = meal.dishes.filter((dish) => dish.weightAdjustment);
  for (const dish of adjustable) {
    const text = drafts[dish.dishId]?.normalize("NFKC").trim();
    if (!text) continue;
    const grams = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN;
    try {
      measurements[dish.dishId] = calculateWeight(
        dish,
        dish.weightAdjustment!.sourceIngredientId,
        { kind: "measured", grams },
      );
      measuredGrams[dish.dishId] = grams;
    } catch (error) {
      errors[dish.dishId] =
        error instanceof Error
          ? error.message
          : "入力した重さを確認してください";
    }
  }
  function portionAmount(
    dish: CompiledDish,
    ingredient: CompiledDish["portions"][number],
  ) {
    const value = measurements[dish.dishId]?.amounts[ingredient.id];
    if (value !== undefined) return Number(value.toPrecision(12));
    const spec = dish.weightAdjustment;
    if (
      errors[dish.dishId] &&
      spec &&
      (spec.sourceIngredientId === ingredient.id ||
        spec.scaledIngredientIds.includes(ingredient.id))
    )
      return "—";
    return ingredient.amount;
  }
  const single = meal.dishes.length === 1;
  const toolsFor = (dish: CompiledDish) =>
    new Set([
      ...Object.keys(dish.exclusiveResources),
      ...dish.steps.flatMap((s) => Object.keys(s.resources)),
    ]);
  return (
    <CookingShell
      meal={meal}
      browse={browse}
      onEnter={onEnter}
      measuredGrams={measuredGrams}
      invalidWeight={Object.keys(errors).length > 0}
      heading={
        <section className="overview">
          <p className="eyebrow">調理プレビュー</p>
          <div className="dish-meta">
            <span>{single ? roles[meal.dishes[0].role] : meal.date}</span>
            <span>{single ? meal.dishes[0].playbook : "夕食"}</span>
          </div>
          <h1>{single ? meal.dishes[0].name : "主菜と副菜の献立"}</h1>
          {!single &&
            meal.dishes.map((d) => (
              <p key={d.dishId}>
                {roles[d.role]}　{d.name}
              </p>
            ))}
          <p className="dish-summary">
            <strong>{meal.servings}</strong>人分<span>·</span>
            {meal.portions.length}種の材料<span>·</span>
            {meal.steps.length}工程
          </p>
        </section>
      }
    >
      {(canEditWeights) => (
        <>
          {meal.dishes.map((dish) => {
            const warning = meal.warnings.find(
              (w) => w.recipeId === dish.recipeId,
            );
            return (
              warning && (
                <p key={dish.dishId} className="warning" role="status">
                  <strong>人数を確認してください</strong>
                  <br />
                  {dish.name}は{warning.min}〜{warning.max}
                  人分の設定です。指定人数は
                  {warning.requested}
                  人です。
                </p>
              )
            );
          })}
          <nav aria-label="ページ内の移動">
            <a data-testid="ingredients-link" href="#ingredients">
              材料・器具
            </a>
            <a data-testid="steps-link" href="#steps">
              調理の手順 <span aria-hidden="true">↓</span>
            </a>
          </nav>
          <div className="columns">
            <section id="ingredients" className="ingredients">
              <h2>
                材料 <small>{meal.servings}人分</small>
              </h2>
              {meal.dishes.map((dish) => (
                <div key={dish.dishId}>
                  {!single && (
                    <h3>
                      {roles[dish.role]}　{dish.name}
                    </h3>
                  )}
                  <dl>
                    {dish.portions.map((i) => (
                      <div data-testid="ingredient" key={i.id}>
                        <dt>{i.name}</dt>
                        <dd>
                          {dish.weightAdjustment?.sourceIngredientId ===
                          i.id ? (
                            <input
                              className="ingredient-grams"
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              aria-label={i.name + "の実測重量"}
                              aria-invalid={!!errors[dish.dishId]}
                              aria-describedby={
                                errors[dish.dishId]
                                  ? "weight-error-" + dish.dishId
                                  : undefined
                              }
                              disabled={!canEditWeights}
                              placeholder={String(i.amount)}
                              value={drafts[dish.dishId] ?? String(i.amount)}
                              onFocus={(event) => event.currentTarget.select()}
                              onChange={(event) =>
                                setDrafts({
                                  ...drafts,
                                  [dish.dishId]: event.target.value,
                                })
                              }
                            />
                          ) : (
                            portionAmount(dish, i)
                          )}{" "}
                          <span>{units[i.unit] ?? i.unit}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {errors[dish.dishId] && (
                    <p
                      className="warning"
                      id={"weight-error-" + dish.dishId}
                      role="alert"
                    >
                      {errors[dish.dishId]}
                    </p>
                  )}
                  <h3>使う器具</h3>
                  <ul className="equipment">
                    {Array.from(toolsFor(dish), (id) => (
                      <li key={id}>{labels[id] ?? id}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
            <section id="steps" className="steps">
              <h2>調理の手順</h2>
              {meal.dishes.map((dish) => (
                <div key={dish.dishId}>
                  {!single && (
                    <h3>
                      {roles[dish.role]}　{dish.name}
                    </h3>
                  )}
                  <ol>
                    {dish.steps.map((s, index) => (
                      <li key={s.id} data-testid="step">
                        <span className="step-no" aria-hidden="true">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <p className="action">{actions[s.action]}</p>
                          <h3>{s.instruction}</h3>
                          {s.ingredients.length > 0 && (
                            <ul className="portions">
                              {s.ingredients.map((i) => (
                                <li key={i.id}>
                                  {i.name}{" "}
                                  <strong>
                                    {portionAmount(dish, i)}{" "}
                                    {units[i.unit] ?? i.unit}
                                  </strong>
                                </li>
                              ))}
                            </ul>
                          )}
                          {s.appliance && (
                            <p>
                              {labels[s.appliance.resource] ??
                                s.appliance.resource}{" "}
                              · {s.appliance.setting}
                            </p>
                          )}
                          {s.completion && <p>確認すること　{s.completion}</p>}
                          {s.safetyNote && <p>注意　{s.safetyNote}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </CookingShell>
  );
}
