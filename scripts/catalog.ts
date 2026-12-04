import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { compileMeal, makeCatalog, mealIdOf } from "../src/compiler";
import {
  readDefinition,
  type Definitions,
  type Group,
} from "../src/domain/schema";
import type { Catalog, CompiledMeal } from "../src/domain/types";
import { DefinitionError, definitionError } from "../src/domain/diagnostic";
import { shopping } from "../src/shopping";
import { shoppingJson, shoppingMarkdown } from "../src/shopping/format";
import { addDays, weekStart } from "../src/shopping/week";
const allowedMeals = JSON.parse(
  readFileSync(new URL("./public-meals.json", import.meta.url), "utf8"),
) as string[];
const allowedInputs = JSON.parse(
  readFileSync(new URL("./public-inputs.json", import.meta.url), "utf8"),
) as string[];
export function loadInputs(root: string, publicOnly: boolean): Definitions {
  if (!lstatSync(root).isDirectory())
    throw new Error(root + " は通常のディレクトリが必要です");
  const actual: string[] = [];
  const sourcePaths: NonNullable<Definitions["sourcePaths"]> = {};
  function read<G extends Group>(group: G, path: string) {
    const file = join(root, path);
    if (!lstatSync(file).isFile())
      throw new Error(path + " は通常ファイルが必要です");
    actual.push(path);
    return readDefinition(group, readFileSync(file, "utf8"), path);
  }
  function list<G extends keyof NonNullable<Definitions["sourcePaths"]>>(
    group: G,
  ) {
    const dir = join(root, group);
    const paths: string[] = [];
    sourcePaths[group] = paths;
    if (!lstatSync(dir).isDirectory())
      throw new Error(dir + " は通常のディレクトリが必要です");
    return readdirSync(dir, { withFileTypes: true })
      .filter((e) => !e.name.startsWith("."))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((e) => {
        if (!e.isFile() || !e.name.endsWith(".yaml"))
          throw new Error(
            group + "/" + e.name + " は通常のYAMLファイルが必要です",
          );
        const path = group + "/" + e.name;
        paths.push(path);
        return read(group, path);
      });
  }
  const defs = {
    sourcePaths,
    playbooks: list("playbooks"),
    flavors: list("flavors"),
    recipes: list("recipes"),
    "meal-plans": list("meal-plans"),
    kitchen: read("kitchen", "kitchen.yaml"),
    policy: read("policy", "policy.yaml"),
  };
  if (
    publicOnly &&
    JSON.stringify(actual.sort()) !== JSON.stringify([...allowedInputs].sort())
  )
    throw new Error("公開用の入力一覧と一致しません: " + actual.join(", "));
  if (publicOnly) {
    const mealIds = defs["meal-plans"]
      .flatMap((plan) => plan.meals.map(mealIdOf))
      .sort();
    if (JSON.stringify(mealIds) !== JSON.stringify([...allowedMeals].sort()))
      throw new Error("公開用の食事一覧と一致しません");
  }
  return defs;
}
export const serialize = (value: unknown) =>
  JSON.stringify(
    value,
    (_key, item) =>
      item !== null && typeof item === "object" && !Array.isArray(item)
        ? Object.fromEntries(
            Object.keys(item)
              .sort()
              .map((key) => [key, item[key]]),
          )
        : item,
    2,
  ) + "\n";
function writeAtomic(path: string, contents: string) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(tmp, contents, { flag: "wx" });
    renameSync(tmp, path);
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      /* Temp file was not created. */
    }
    throw error;
  }
}
function meals(c: Catalog) {
  return c.definitions["meal-plans"].flatMap((p) =>
    p.meals.map((m) => {
      const result = compileMeal(c, mealIdOf(m), m.servings);
      if (!result.ok) throw new DefinitionError(result.errors[0]);
      return result.value;
    }),
  );
}
export function weekFiles(c: Catalog) {
  const files = new Map<string, string>();
  for (const plan of c.definitions["meal-plans"]) {
    if (!/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(plan.week))
      throw Error("不正な週IDです");
    const from = weekStart(plan.meals[0].date);
    const result = shopping(c, { from, through: addDays(from, 6) });
    if (!result.ok) throw Error("週の買い物を生成できません: " + plan.week);
    const base = "shopping/" + plan.week + "/shopping.";
    files.set(base + "json", shoppingJson(result.value));
    files.set(base + "md", shoppingMarkdown(result.value));
  }
  return files;
}
function replaceWeeklyFiles(catalogPath: string, next: Map<string, string>) {
  const root = dirname(catalogPath);
  let previous = new Map<string, string>();
  const oldFile = lstatSync(catalogPath, { throwIfNoEntry: false });
  if (oldFile) {
    if (!oldFile.isFile())
      throw Error("カタログの出力先は通常ファイルを指定してください");
    const old = JSON.parse(readFileSync(catalogPath, "utf8"));
    if (old.schemaVersion !== 1 || !Array.isArray(old.compiledMeals))
      throw Error(
        "既存ファイルは生成済みカタログではありません: " + catalogPath,
      );
    previous = weekFiles(old);
  }
  const obsolete: string[] = [];
  const names = new Set([...previous.keys(), ...next.keys()]);
  for (const name of names) {
    const target = join(root, name);
    for (const parent of [join(root, "shopping"), dirname(target)]) {
      const stat = lstatSync(parent, { throwIfNoEntry: false });
      if (stat && !stat.isDirectory())
        throw Error("生成先が通常のディレクトリではありません: " + parent);
    }
    const stat = lstatSync(target, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile())
      throw Error("生成先が通常ファイルではありません: " + target);
    const body = readFileSync(target, "utf8");
    if (body !== previous.get(name) && body !== next.get(name))
      throw Error("別の内容の既存ファイルを保護しました: " + target);
    if (!next.has(name)) obsolete.push(target);
  }
  for (const [name, body] of next) writeAtomic(join(root, name), body);
  for (const target of obsolete) unlinkSync(target);
  for (const dir of new Set(obsolete.map((target) => dirname(target))))
    if (!readdirSync(dir).length) rmdirSync(dir);
}
export function runCli(args: string[]): string {
  const {
    positionals: [command],
    values,
  } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      data: { type: "string", default: "data" },
      out: { type: "string", default: "generated/catalog.json" },
      revision: { type: "string" },
      from: { type: "string" },
      through: { type: "string" },
      count: { type: "string", multiple: true },
      base: { type: "string" },
      current: { type: "string" },
      local: { type: "boolean" },
      meal: { type: "string" },
      servings: { type: "string" },
    },
  });
  function catalog() {
    const revision =
      values.revision ??
      execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    return makeCatalog(loadInputs(values.data!, !values.local), revision);
  }
  if (command === "validate")
    return catalog().definitions.recipes.length + " 品を検証しました";
  if (command === "compile") {
    const c = catalog();
    const compiled = serialize({ ...c, compiledMeals: meals(c) });
    replaceWeeklyFiles(values.out!, weekFiles(c));
    writeAtomic(values.out!, compiled);
    return values.out!;
  }
  if (command === "shopping") {
    if (!values.from || !values.through)
      throw Error("--from と --through を指定してください");
    const counts: Record<string, number> = {};
    for (const arg of values.count ?? []) {
      const pair = /^(\d{4}-\d\d-\d\d\/(?:breakfast|lunch|dinner))=(\d+)$/.exec(
        arg,
      );
      if (!pair || Object.hasOwn(counts, pair[1]))
        throw Error("--count は食事ID=人数で1食につき1回指定してください");
      counts[pair[1]] = Number(pair[2]);
    }
    const list = shopping(
      catalog(),
      { from: values.from, through: values.through },
      counts,
    );
    if (!list.ok)
      throw Error(
        list.error.code === "invalidRange"
          ? "日付範囲が正しくありません"
          : "人数または食事IDが正しくありません",
      );
    const out = values.out!;
    if (!args.includes("--out") && !args.some((a) => a.startsWith("--out=")))
      return shoppingJson(list.value);
    if (!out.endsWith(".json") && !out.endsWith(".md"))
      throw Error("--out は .json または .md を指定してください");
    writeAtomic(
      out,
      out.endsWith(".md")
        ? shoppingMarkdown(list.value)
        : shoppingJson(list.value),
    );
    return out;
  }
  if (command === "meal") {
    const c = catalog();
    const meal = c.definitions["meal-plans"]
      .flatMap((p) => p.meals)
      .find((m) => !values.meal || mealIdOf(m) === values.meal);
    if (!meal)
      throw definitionError(
        "unknownReference",
        values.meal ?? "meal-plans",
        "献立がありません",
        "meal-plans/",
      );
    const result = compileMeal(
      c,
      mealIdOf(meal),
      values.servings === undefined ? meal.servings : Number(values.servings),
    );
    if (!result.ok) throw new DefinitionError(result.errors[0]);
    return serialize(result.value).trimEnd();
  }
  if (command === "diff") {
    const before = values.base ? readCompiledSnapshot(values.base) : [],
      after = values.current
        ? readCompiledSnapshot(values.current)
        : meals(catalog());
    const ids = new Set([...before, ...after].map((m) => m.mealId));
    const changes = [];
    for (const id of [...ids].sort()) {
      const oldMeal = before.find((m) => m.mealId === id),
        newMeal = after.find((m) => m.mealId === id);
      const oldValue = oldMeal
          ? { ...oldMeal, catalogRevision: undefined }
          : null,
        newValue = newMeal ? { ...newMeal, catalogRevision: undefined } : null;
      if (serialize(oldValue) !== serialize(newValue))
        changes.push({ mealId: id, before: oldValue, after: newValue });
    }
    return serialize(changes).trimEnd();
  }
  throw new Error("validate、compile、meal または diff を指定してください");
}
function readCompiledSnapshot(path: string): CompiledMeal[] {
  const snapshot = JSON.parse(readFileSync(path, "utf8"));
  // A baseline made by the first CLI can export its original compiler's meals
  // as additions. Never rebuild that baseline using the current compiler.
  if (
    Array.isArray(snapshot) &&
    snapshot.every(
      (row) => row?.before === null && row.after?.mealId === row.mealId,
    )
  )
    return snapshot.map((row) => row.after);
  if (Array.isArray(snapshot?.compiledMeals)) return snapshot.compiledMeals;
  throw new Error(
    path + " にコンパイル済みの献立がありません。基準版のCLIで生成してください",
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const output = runCli(process.argv.slice(2));
    process.stdout.write(output.endsWith("\n") ? output : output + "\n");
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
