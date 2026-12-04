import { expect, it, afterEach } from "vitest";
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  renameSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { loadInputs, runCli, serialize } from "../../scripts/catalog";
import { routeFiles, verifyExport } from "../../scripts/verify-export";
const roots: string[] = [];
function dir() {
  const r = mkdtempSync(join(tmpdir(), "kitchenops-cli-"));
  roots.push(r);
  return r;
}
afterEach(() => {
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});
it("意味検証の診断に実際のファイル名と原因のIDを含める", () => {
  const r = dir();
  cpSync("data", r, { recursive: true });
  const path = "recipes/independent-name.yaml",
    full = join(r, path);
  renameSync(join(r, "recipes/lemon-cucumber.yaml"), full);
  const original = readFileSync(full, "utf8");
  const validate = () =>
    runCli(["validate", "--data", r, "--local", "--revision", "abc"]);
  writeFileSync(
    full,
    original.replace("playbook: assemble", "playbook: missing"),
  );
  expect(validate).toThrow(
    expect.objectContaining({
      diagnostic: {
        code: "unknownReference",
        id: "missing",
        path,
        reason: expect.stringContaining("プレイブック"),
      },
    }),
  );
  writeFileSync(full, original);
  const duplicate = "recipes/z-copy.yaml";
  cpSync(full, join(r, duplicate));
  expect(validate).toThrow(
    expect.objectContaining({
      diagnostic: {
        code: "duplicateId",
        id: "lemon-cucumber",
        path: duplicate,
        reason: expect.stringContaining("重複"),
      },
    }),
  );
});
it("定義が同じでも旧版と新版のコンパイル結果の差を表示する", () => {
  const r = dir(),
    current = join(r, "current.json"),
    base = join(r, "base.json");
  runCli(["compile", "--out", current, "--revision", "head"]);
  const baseline = JSON.parse(readFileSync(current, "utf8"));
  baseline.compiledMeals[0].steps[0].instruction = "旧版の展開結果";
  writeFileSync(base, serialize(baseline));
  const compare = () =>
    JSON.parse(
      runCli([
        "diff",
        "--base",
        base,
        "--current",
        current,
        "--data",
        join(r, "unused"),
      ]),
    );
  const [change] = compare();
  expect(change.before.steps[0].instruction).toBe("旧版の展開結果");
  expect(change.after.steps[0].instruction).toBe(
    "きゅうりを洗い、薄い輪切りにする",
  );
  writeFileSync(
    base,
    serialize(
      baseline.compiledMeals.map((meal: { mealId: string }) => ({
        mealId: meal.mealId,
        before: null,
        after: meal,
      })),
    ),
  );
  expect(compare()).toEqual([change]);
});
it("同値の器具マップから同一のバイト列を作り、料理と工程の順序を保存する", () => {
  const r = dir();
  cpSync("data", r, { recursive: true });
  const output = join(r, "catalog.json"),
    args = [
      "compile",
      "--data",
      r,
      "--out",
      output,
      "--revision",
      "abc",
      "--local",
    ];
  runCli(args);
  const a = readFileSync(output, "utf8");
  const { resources } = loadInputs(r, false).kitchen;
  writeFileSync(
    join(r, "kitchen.yaml"),
    JSON.stringify({
      schemaVersion: 1,
      resources: Object.fromEntries(Object.entries(resources).reverse()),
    }),
  );
  runCli(args);
  expect(readFileSync(output, "utf8")).toBe(a);
  const meal = JSON.parse(a).compiledMeals[0];
  const reversed = [...meal.steps].reverse();
  expect(
    JSON.parse(serialize({ steps: reversed, dishes: ["second", "first"] })),
  ).toEqual({ steps: reversed, dishes: ["second", "first"] });
});
it("公開ルートとビルド由来の資産だけを配布する", () => {
  const r = dir();
  function put(path: string, content = "page") {
    const full = join(r, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  routeFiles.forEach((f) => put("out/" + f));
  put(".next/static/chunks/build.js", "compiled");
  put("out/_next/static/chunks/build.js", "compiled");
  expect(() => verifyExport(r)).not.toThrow();
  for (const path of [
    "out/private.json",
    "out/preview/2/notes.txt",
    "out/_next/static/notes.txt",
    "public/private.json",
  ]) {
    put(path);
    expect(() => verifyExport(r)).toThrow("未登録");
    rmSync(join(r, path));
  }
  put("out/_next/static/chunks/build.js", "changed");
  expect(() => verifyExport(r)).toThrow("ビルドと異なる");
});
it("検証して元データを公開用として読める", () =>
  expect(runCli(["validate", "--revision", "abc"])).toBe(
    loadInputs("data", true).recipes.length + " 品を検証しました",
  ));
it("同じ入力から2回同じファイルを生成する", () => {
  const output = join(dir(), "catalog.json");
  const args = ["compile", "--out", output, "--revision", "abc"];
  runCli(args);
  const a = readFileSync(output, "utf8");
  runCli(args);
  expect(readFileSync(output, "utf8")).toBe(a);
  expect(JSON.parse(a).catalogRevision).toBe("abc");
  expect(
    JSON.parse(runCli(["diff", "--base", output, "--revision", "other"])),
  ).toEqual([]);
});
it("初回は対象料理を追加として差分に含める", () =>
  expect(
    JSON.parse(runCli(["diff", "--revision", "abc"]))[0].after.dishes[0].name,
  ).toBe("きゅうりの塩レモン和え"));
it("食事のCLIプレビューと人数エラーを出す", () => {
  expect(
    JSON.parse(runCli(["meal", "--servings", "4"])).portions[0].amount,
  ).toBe(488);
  expect(() => runCli(["meal", "--servings", "0"])).toThrow("人数");
  expect(() => runCli(["meal", "--meal", "?"])).toThrow("献立");
});
it("未登録の入力を公開用カタログに含めない", () => {
  const r = dir();
  cpSync("data", r, { recursive: true });
  cpSync(
    join(r, "recipes/lemon-cucumber.yaml"),
    join(r, "recipes/private.yaml"),
  );
  expect(() => loadInputs(r, true)).toThrow("公開用");
  expect(loadInputs(r, false).recipes.length).toBe(
    loadInputs("data", false).recipes.length + 1,
  );
});
it("ディレクトリを指すリンクや未知のファイルを拒否", () => {
  const r = dir();
  cpSync("data", r, { recursive: true });
  symlinkSync(join(r, "recipes"), join(r, "recipes/link"));
  expect(() => loadInputs(r, false)).toThrow("link");
});
it("不正な定義で非ゼロ終了し、既存出力を保持する", () => {
  const r = dir();
  cpSync("data", r, { recursive: true });
  writeFileSync(join(r, "recipes/lemon-cucumber.yaml"), "schemaVersion: 99");
  const out = join(r, "result.json");
  writeFileSync(out, "prior");
  const p = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/catalog.ts",
      "compile",
      "--data",
      r,
      "--out",
      out,
      "--revision",
      "abc",
    ],
    { encoding: "utf8" },
  );
  expect(p.status).toBe(1);
  expect(p.stderr).toContain("recipes/lemon-cucumber.yaml");
  expect(readFileSync(out, "utf8")).toBe("prior");
});
