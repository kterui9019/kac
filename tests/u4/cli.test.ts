import { afterEach, expect, it } from "vitest";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  cpSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli, loadInputs } from "../../scripts/catalog";
import { verifyExport, routeFiles } from "../../scripts/verify-export";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { makeCatalog } from "../../src/compiler";
import { shopping } from "../../src/shopping";
import { shoppingJson, shoppingMarkdown } from "../../src/shopping/format";
const roots: string[] = [];
const temp = () => {
  const root = mkdtempSync(join(tmpdir(), "weekly-"));
  roots.push(root);
  return root;
};
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});
const period = [
  "--from",
  "2026-12-07",
  "--through",
  "2026-12-13",
  "--revision",
  "same",
];
it("画面とCLIで任意の人数・期間のJSONとMarkdownがバイト一致", () => {
  const root = temp();
  const id = "2026-12-07/dinner";
  const c = makeCatalog(loadInputs("data", true), "same");
  const r = shopping(
    c,
    { from: "2026-12-07", through: "2026-12-13" },
    { [id]: 4 },
  );
  if (!r.ok) throw Error();
  for (const [format, body] of [
    ["json", shoppingJson(r.value)],
    ["md", shoppingMarkdown(r.value)],
  ]) {
    const f = join(root, "list." + format);
    runCli(["shopping", ...period, "--count", id + "=4", "--out", f]);
    expect(readFileSync(f, "utf8")).toBe(body);
  }
});
it("同じリビジョンの週別2形式を再現できる", () => {
  const root = temp();
  const args = [
    "compile",
    "--revision",
    "same",
    "--out",
    join(root, "catalog.json"),
  ];
  runCli(args);
  const json = join(root, "shopping/2026-W50/shopping.json");
  const result = readFileSync(json, "utf8");
  expect(result).toBe(runCli(["shopping", ...period]));
  expect(
    readFileSync(join(root, "shopping/2026-W50/shopping.md"), "utf8"),
  ).toContain("same");
  runCli(args);
  expect(readFileSync(json, "utf8")).toBe(result);
});
it("逆順・不正人数・拡張子エラーで既存ファイルを保持", () => {
  const root = temp();
  const f = join(root, "prior.json");
  writeFileSync(f, "prior");
  for (const extra of [
    ["--from", "2030-01-01"],
    ["--count", "2026-12-07/dinner=0"],
    ["--count", "unknown"],
    ["--out", join(root, "f.exe")],
  ])
    expect(() =>
      runCli(["shopping", ...period, "--out", f, ...extra]),
    ).toThrow();
  expect(readFileSync(f, "utf8")).toBe("prior");
});
it("期間指定必須。該当食ゼロなら空リストを出力", () => {
  expect(() => runCli(["shopping", "--revision", "same"])).toThrow();
  expect(
    JSON.parse(
      runCli([
        "shopping",
        "--from",
        "2026-01-01",
        "--through",
        "2026-01-01",
        "--revision",
        "same",
      ]),
    ).items,
  ).toEqual([]);
});
it("同週に追加した個人用食事を公開カタログ・買い物ファイルに出さない", () => {
  const root = temp(),
    data = join(root, "data");
  cpSync("data", data, { recursive: true });
  const plan = join(data, "meal-plans/2026-W50.yaml");
  writeFileSync(
    plan,
    readFileSync(plan, "utf8") +
      '  - date: "2026-12-07"\n    slot: lunch\n    servings: 1\n    dishes: [{ recipe: tomato-tofu, role: main }]\n',
  );
  const recipe = join(data, "recipes/tomato-tofu.yaml");
  writeFileSync(
    recipe,
    readFileSync(recipe, "utf8").replace(
      "カットトマト（食塩無添加）",
      "個人材料マーカー",
    ),
  );
  const out = join(root, "catalog.json");
  expect(() =>
    runCli(["compile", "--data", data, "--out", out, "--revision", "r"]),
  ).toThrow("公開用の食事");
  for (const f of [
    out,
    join(root, "shopping/2026-W50/shopping.md"),
    join(root, "shopping/2026-W50/shopping.json"),
  ])
    expect(existsSync(f)).toBe(false);
  expect(runCli(["shopping", "--local", "--data", data, ...period])).toContain(
    "個人材料マーカー",
  );
});
it("静的配布物の形式・リビジョンの不一致や未登録ファイルを拒む", () => {
  const root = temp();
  const file = "shopping/2026-W50/shopping.json";
  const list = runCli(["shopping", ...period]);
  const approved = new Map([[file, list]]);
  function write(path: string, body: string) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  mkdirSync(join(root, ".next/static"), { recursive: true });
  for (const f of routeFiles) write("out/" + f, "html");
  write("out/" + file, list);
  expect(() => verifyExport(root, approved)).not.toThrow();
  write("out/" + file, list.replace("same", "other-revision"));
  expect(() => verifyExport(root, approved)).toThrow("カタログと一致");
  write("out/" + file, list);
  write("out/shopping/private.md", "買い物メモ");
  expect(() => verifyExport(root, approved)).toThrow("未登録");
});
it("翌週とレシピを追加して検証・生成し、取り下げ後は前の週の生成物だけを除く", () => {
  const root = temp(),
    data = join(root, "data");
  cpSync("data", data, { recursive: true });
  const nextRecipe = join(data, "recipes/second-cabbage.yaml");
  const source = readFileSync(join(data, "recipes/lemon-cabbage.yaml"), "utf8");
  writeFileSync(
    nextRecipe,
    source
      .replace("id: lemon-cabbage", "id: second-cabbage")
      .replace("name: キャベツの塩レモン和え", "name: 翌週のキャベツ"),
  );
  const week = join(data, "meal-plans/2026-W51.yaml");
  const plan = {
    schemaVersion: 1,
    week: "2026-W51",
    meals: Array.from({ length: 7 }, (_, i) => ({
      date: "2026-12-" + (14 + i),
      slot: "dinner",
      servings: 3,
      dishes: [
        { recipe: "tofu-steak", role: "main" },
        { recipe: "second-cabbage", role: "side" },
      ],
    })),
  };
  writeFileSync(week, JSON.stringify(plan));
  const custom = join(root, "my-output", "catalog.json"),
    args = ["--data", data, "--local", "--revision", "r"];
  expect(runCli(["validate", ...args])).toContain("品を検証");
  runCli(["compile", ...args, "--out", custom]);
  const folder = join(dirname(custom), "shopping/2026-W51"),
    latest = JSON.parse(readFileSync(join(folder, "shopping.json"), "utf8"));
  expect(latest.meals).toHaveLength(7);
  expect(latest.items).toContainEqual(
    expect.objectContaining({ name: "キャベツ", amount: 2562 }),
  );
  writeFileSync(join(folder, "私のメモ.md"), "ユーザーのメモ");
  const personal = join(dirname(custom), "shopping/backup.json");
  runCli([
    "shopping",
    ...args,
    "--from",
    "2026-12-14",
    "--through",
    "2026-12-20",
    "--out",
    personal,
  ]);
  rmSync(week);
  runCli(["compile", ...args, "--out", custom]);
  expect(existsSync(join(folder, "shopping.json"))).toBe(false);
  expect(existsSync(join(folder, "shopping.md"))).toBe(false);
  expect(readFileSync(join(folder, "私のメモ.md"), "utf8")).toBe(
    "ユーザーのメモ",
  );
  expect(readFileSync(personal, "utf8")).toContain("2026-12-14");
  expect(
    existsSync(join(dirname(custom), "shopping/2026-W50/shopping.md")),
  ).toBe(true);
});
it("既存の別用途ファイルを保護して生成を中止する", () => {
  const root = temp();
  const target = join(root, "shopping/2026-W50/shopping.md");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, "別用途の内容");
  expect(() =>
    runCli([
      "compile",
      "--revision",
      "new",
      "--out",
      join(root, "catalog.json"),
    ]),
  ).toThrow("保護");
  expect(readFileSync(target, "utf8")).toBe("別用途の内容");
  expect(existsSync(join(root, "shopping/2026-W50/shopping.json"))).toBe(false);
});
