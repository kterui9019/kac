import { describe, it, expect } from "vitest";
import { makeCatalog, compileMeal } from "../../src/compiler";
import type { Definitions } from "../../src/domain/schema";
import { fixture, mealId } from "./fixture";
function expand(defs: Definitions, n = 2) {
  const c = makeCatalog(defs, "rev"),
    r = compileMeal(c, mealId, n);
  if (!r.ok) throw new Error(r.errors.join());
  return r.value;
}
describe("料理の展開", () => {
  it("味付けフェーズで生成する計量と混合も許可リストに従う", () => {
    const d = fixture(),
      phase = d.playbooks[0].phases[1];
    for (const permitted of [["measure"], ["mix"], ["serve"]] as const) {
      phase.allowedActions = [...permitted];
      expect(() => makeCatalog(d, "rev")).toThrow("forbiddenAction");
    }
    phase.allowedActions = ["measure", "mix"];
    expect(
      expand(d)
        .steps.filter((step) => step.phaseId === phase.id)
        .map((step) => step.action),
    ).toEqual(["measure", "measure", "mix"]);
  });
  it("専有家電の加熱にも明示設定を要求する", () => {
    const d = fixture(),
      step = d.recipes[0].bindings.finish[0];
    d.recipes[0].exclusiveResources.bistro = 1;
    step.action = "heat";
    step.completion = "仕上がりを確認";
    d.playbooks[0].phases[2].allowedActions!.push("heat");
    expect(() => makeCatalog(d, "rev")).toThrow("invalidAppliance");
    for (const resource of ["bowl", "hotcook"]) {
      step.appliance = { resource, setting: "中" };
      expect(() => makeCatalog(d, "rev")).toThrow("invalidAppliance");
    }
    step.appliance = { resource: "bistro", setting: "指定モード" };
    expect(
      expand(d).steps.find((s) => s.action === "heat")?.resources.bistro,
    ).toBe(1);
  });
  it("料理の順序で計量・混合を挿入し、全量を一度だけ数える", () => {
    const m = expand(fixture());
    expect(m.steps.map((s) => s.action)).toEqual([
      "prepare",
      "measure",
      "measure",
      "mix",
      "mix",
      "rest",
      "serve",
    ]);
    expect(m.portions.map((i) => i.amount)).toEqual([244, 4, 2]);
    expect(m.steps[0].dependsOn).toEqual([]);
    m.steps
      .slice(1)
      .forEach((s, i) => expect(s.dependsOn).toContain(m.steps[i].id));
    expect(m.steps[4].uses).toContain("sauce");
  });
  it("人数ごとに味付けの基準人数から独立して換算し加熱条件・器具数を保つ", () => {
    const d = fixture();
    d.flavors[0].baseServings = 4;
    const s = d.recipes[0].bindings.finish[0];
    s.action = "heat";
    s.completion = "仕上がりを確認";
    s.timerSeconds = 60;
    d.playbooks[0].phases[2].allowedActions!.push("heat");
    const m = expand(d, 4);
    expect(m.portions.map((i) => i.amount)).toEqual([488, 4, 2]);
    expect(m.steps[4].timerSeconds).toBe(60);
    expect(m.kitchen.resources).toEqual(d.kitchen.resources);
  });
  it("対応人数と入力エラーを区別する", () => {
    const d = fixture();
    expect(expand(d, 4).warnings).toEqual([]);
    expect(expand(d, 5).warnings[0].max).toBe(4);
    const c = makeCatalog(d, "rev");
    expect(compileMeal(c, mealId, 0)).toMatchObject({
      ok: false,
      errors: [
        {
          code: "invalidServings",
          id: mealId,
          path: "meal-plans/2026-W50.yaml",
          reason: expect.stringContaining("人数"),
        },
      ],
    });
    expect(compileMeal(c, "?", 2).ok).toBe(false);
  });
  it("同じ料理の出現順ごとに工程と材料が独立する", () => {
    const d = fixture(),
      m = d["meal-plans"][0].meals[0];
    m.dishes.push(m.dishes[0]);
    const result = expand(d);
    expect(new Set(result.steps.map((s) => s.id)).size).toBe(14);
  });
  const invalid: [string, (d: Definitions) => void, RegExp][] = [
    ["重複ID", (d) => d.recipes.push(d.recipes[0]), /重複/],
    ["参照切れ", (d) => (d.recipes[0].playbook = "unknown"), /unknown/],
    ["味付けの割当違反", (d) => delete d.recipes[0].flavor, /味付け/],
    [
      "禁止操作",
      (d) => (d.recipes[0].bindings.prep[0].action = "rest"),
      /禁止/,
    ],
    ["欠落フェーズ", (d) => delete d.recipes[0].bindings.prep, /prep/],
    [
      "重複take",
      (d) => d.recipes[0].bindings.prep[0].take!.push("cucumber"),
      /重複take/,
    ],
    [
      "未定義take",
      (d) => (d.recipes[0].bindings.prep[0].take = ["no"]),
      /未定義/,
    ],
    [
      "準備前uses",
      (d) => (d.recipes[0].bindings.prep[0].uses = ["sauce"]),
      /準備前/,
    ],
    [
      "未使用材料",
      (d) =>
        d.recipes[0].ingredients.push({
          ...d.recipes[0].ingredients[0],
          id: "extra",
        }),
      /未使用/,
    ],
    ["器具不足", (d) => (d.recipes[0].exclusiveResources.bowl = 3), /器具不足/],
    [
      "工程の器具不足",
      (d) => (d.recipes[0].bindings.prep[0].resources = { board: 2 }),
      /器具不足/,
    ],
    [
      "循環",
      (d) => (d.recipes[0].bindings.prep[0].dependsOn = ["serve"]),
      /循環/,
    ],
    [
      "依存切れ",
      (d) => (d.recipes[0].bindings.prep[0].dependsOn = ["missing"]),
      /missing/,
    ],
  ];
  it.each(invalid)("%sを拒否", (_, change, reason) => {
    const d = fixture();
    change(d);
    expect(() => makeCatalog(d, "rev")).toThrow(reason);
  });
  it("採用されていない料理にも検証を適用する", () => {
    const d = fixture();
    d.recipes.push({ ...d.recipes[0], id: "other", playbook: "undefined" });
    expect(() => makeCatalog(d, "rev")).toThrow("other");
  });
});
