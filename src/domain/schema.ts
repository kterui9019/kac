import { z } from "zod";
import { parseDocument } from "yaml";
import { definitionError } from "./diagnostic";

const name = z.string().trim().min(1);
const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .refine((value) => value !== "constructor");
const count = z.number().int().positive().safe();
const quantity = z.number().positive().finite();
const resources = z.record(id, count);
const version = z.literal(1);
// Appliances whose operation needs a recipe-specific program, power or speed.
// Passive cookware such as a steamer or insulated pot has no such setting.
const configurableAppliances = new Set([
  "hotcook",
  "bistro",
  "multi-grill",
  "microwave",
  "multiquick",
]);
export function applianceProblem(
  step: {
    action: string;
    resources?: Record<string, number>;
    appliance?: { resource: string; setting: string };
    completion?: string;
  },
  exclusive: Record<string, number> = {},
): string | undefined {
  const used = Object.keys(step.resources ?? {}).filter((id) =>
    configurableAppliances.has(id),
  );
  const reserved = Object.keys(exclusive).filter((id) =>
    configurableAppliances.has(id),
  );
  if (used.some((id) => step.appliance?.resource !== id))
    return (
      "使用する家電 " + used.join("、") + " の対象と設定を指定してください"
    );
  if (
    step.action === "heat" &&
    !used.length &&
    reserved.length &&
    !reserved.some((id) => id === step.appliance?.resource)
  )
    return "加熱に使う専有家電の対象と設定を指定してください";
  if (
    step.appliance &&
    (!step.appliance.setting.trim() || !step.completion?.trim())
  )
    return "家電の設定と仕上がりの確認条件が必要です";
}
const action = z.enum([
  "prepare",
  "measure",
  "mix",
  "heat",
  "check",
  "serve",
  "rest",
  "clean",
]);
const ingredient = z.strictObject({
  id,
  name,
  key: name.optional(),
  amount: quantity,
  unit: z.enum([
    "g",
    "kg",
    "ml",
    "l",
    "tbsp",
    "tsp",
    "piece",
    "個",
    "本",
    "枚",
    "袋",
  ]),
});
const phase = z
  .strictObject({
    id,
    source: z.enum(["recipe", "flavor"]),
    allowedActions: z.array(action).min(1).optional(),
  })
  .superRefine((v, c) => {
    if (v.source === "recipe" && !v.allowedActions)
      c.addIssue({
        code: "custom",
        message: "料理フェーズには allowedActions が必要です",
      });
  });
const binding = z
  .strictObject({
    id,
    action,
    instruction: name,
    take: z.array(id).optional(),
    uses: z.array(id).optional(),
    dependsOn: z.array(id).optional(),
    resources: resources.optional(),
    mode: z.enum(["active", "wait"]).default("active"),
    estimatedSeconds: count.optional(),
    timerSeconds: count.optional(),
    checkWithinSeconds: count.optional(),
    completion: name.optional(),
    overlapSafe: z.boolean().optional(),
    safetyNote: name.optional(),
    appliance: z.strictObject({ resource: id, setting: name }).optional(),
  })
  .superRefine((s, c) => {
    const issue = (message: string) => c.addIssue({ code: "custom", message });
    const applianceIssue = applianceProblem(s);
    if (applianceIssue) issue(applianceIssue);
    if (s.action === "heat" && !s.completion) issue("加熱の完了条件が必要です");
    if (
      s.mode === "wait" &&
      (s.action !== "rest" ||
        !s.overlapSafe ||
        !s.timerSeconds ||
        !s.safetyNote ||
        !s.completion)
    )
      issue(
        "待ち工程には休ませる操作、安全根拠、タイマー、並行許可、確認条件が必要です",
      );
    if (s.checkWithinSeconds && !s.timerSeconds)
      issue("確認猶予にはタイマーが必要です");
  });
const recipe = z
  .strictObject({
    schemaVersion: version,
    id,
    name,
    baseServings: count,
    minServings: count.optional(),
    maxServings: count.optional(),
    playbook: id,
    flavor: id.optional(),
    weightAdjustment: z
      .strictObject({
        sourceIngredientId: id,
        scaledIngredientIds: z.array(id).min(1),
      })
      .optional(),
    exclusiveResources: resources.default({}),
    ingredients: z.array(ingredient),
    bindings: z.record(id, z.array(binding).min(1)),
  })
  .superRefine((r, c) => {
    if (
      (r.minServings ?? r.baseServings) > r.baseServings ||
      (r.maxServings ?? r.baseServings) < r.baseServings
    )
      c.addIssue({
        code: "custom",
        message: "対応人数の範囲に基準人数を含めてください",
      });
  });
const meal = z.strictObject({
  date: z.iso.date(),
  slot: z.enum(["breakfast", "lunch", "dinner"]),
  servings: count,
  dishes: z
    .array(
      z.strictObject({ recipe: id, role: z.enum(["main", "side", "soup"]) }),
    )
    .min(1),
});
export const schemas = {
  playbooks: z.strictObject({
    schemaVersion: version,
    id,
    name,
    phases: z.array(phase).min(1),
  }),
  flavors: z.strictObject({
    schemaVersion: version,
    id,
    name,
    baseServings: count,
    ingredients: z.array(ingredient).min(1),
  }),
  recipes: recipe,
  "meal-plans": z.strictObject({
    schemaVersion: version,
    week: z.string().regex(/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/),
    meals: z.array(meal).min(1),
  }),
  kitchen: z.strictObject({ schemaVersion: version, resources }),
  policy: z.strictObject({
    schemaVersion: version,
    overlapMarginSeconds: z.number().int().nonnegative(),
    planningHints: z
      .strictObject({
        familiarDays: z.number().int().nonnegative(),
        newDays: z.number().int().nonnegative(),
        freeDays: z.number().int().nonnegative(),
      })
      .optional(),
  }),
};
export type Group = keyof typeof schemas;
export type Definition<G extends Group> = z.output<(typeof schemas)[G]>;
export type Recipe = Definition<"recipes">;
export type Meal = z.output<typeof meal>;
export type Binding = z.output<typeof binding>;
export type Portion = z.output<typeof ingredient>;
export type Definitions = {
  sourcePaths?: Partial<
    Record<"playbooks" | "flavors" | "recipes" | "meal-plans", string[]>
  >;
  playbooks: Definition<"playbooks">[];
  flavors: Definition<"flavors">[];
  recipes: Recipe[];
  "meal-plans": Definition<"meal-plans">[];
  kitchen: Definition<"kitchen">;
  policy: Definition<"policy">;
};

export function readDefinition<G extends Group>(
  group: G,
  source: string,
  path: string,
): Definition<G> {
  let identifier = group as string;
  try {
    const document = parseDocument(source, { uniqueKeys: true });
    if (document.errors.length || document.warnings.length)
      throw new Error(
        [...document.errors, ...document.warnings]
          .map((e) => e.message)
          .join("\n"),
      );
    const value = document.toJS({ maxAliasCount: 0 });
    if (value && typeof value === "object")
      identifier = String(value.id ?? value.week ?? group);
    const result = schemas[group].safeParse(value);
    if (!result.success)
      throw new Error(
        result.error.issues
          .map((i) => i.path.join(".") + " " + i.message)
          .join("\n"),
      );
    return result.data as Definition<G>;
  } catch (error) {
    throw definitionError(
      "invalidSchema",
      identifier,
      error instanceof Error ? error.message : String(error),
      path,
    );
  }
}
