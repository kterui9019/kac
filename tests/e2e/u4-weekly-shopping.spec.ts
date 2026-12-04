import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { shoppingMarkdown } from "../../src/shopping/format";

test("週間献立を7日閲覧し、人数を変えて買い物の両形式を取得", async ({
  page,
  context,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-09T03:00:00Z") });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const day = page.getByTestId("day-2026-12-09");
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".day-row")).toHaveCount(7);
  await page.screenshot({
    path: info.outputPath("week-320.png"),
    fullPage: true,
  });
  await page.getByTestId("preview").click();
  await expect(page.locator(".ingredients")).toContainText(/にんじん\s*100/);
  await expect(
    page.getByTestId("step").filter({ hasText: "0241" }),
  ).toContainText("200mL");
  await page.getByTestId("back-week").click();
  await page.getByTestId("open-shopping").click();
  await page.getByTestId("from").fill("2026-12-09");
  await page.getByTestId("through").fill("2026-12-09");
  await page.getByText("食事ごとの人数を変更").click();
  const count = page.getByRole("group", { name: "2026-12-09 夕食" });
  await count.getByTestId("more").click();
  await count.getByTestId("more").click();
  await expect(count.getByLabel("選択した人数")).toHaveText("4人");
  await expect(
    page.getByTestId("shopping-row").filter({ hasText: "にんじん" }),
  ).toContainText("200");
  await page.setViewportSize({ width: 768, height: 820 });
  await expect(page.getByTestId("from")).toHaveValue("2026-12-09");
  const text = execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "scripts/catalog.ts",
      "shopping",
      "--from",
      "2026-12-09",
      "--through",
      "2026-12-09",
      "--count",
      "2026-12-09/dinner=4",
    ],
    { encoding: "utf8" },
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("copy").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    shoppingMarkdown(JSON.parse(text)),
  );
  for (const [id, body] of [
    ["download-json", text],
    ["download-md", shoppingMarkdown(JSON.parse(text))],
  ]) {
    const received = page.waitForEvent("download");
    await page.getByTestId(id).click();
    const path = await (await received).path();
    expect(readFileSync(path!, "utf8")).toBe(body);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await page.screenshot({
    path: info.outputPath("shopping-320.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByTestId("back-week").click();
  await expect(page.getByLabel("選択した人数")).toHaveText("4人");
});
test("未登録日・日付エラー・コピー拒否を案内し、読み込み後はオフラインで参照", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date("2026-12-01T03:00:00Z") });
  await page.goto("/");
  await expect(page.getByText("今日の夕食は未登録です")).toBeVisible();
  await page.getByTestId("prev-week").click();
  await expect(page.getByText("この日の夕食は未登録です。")).toBeVisible();
  await page.getByTestId("next-week").click();
  await context.setOffline(true);
  await page.getByTestId("open-shopping").click();
  await page.getByTestId("through").fill("2026-12-01");
  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(page.getByTestId("download-json")).toHaveCount(0);
  await page.getByTestId("through").fill("2026-12-08");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("denied");
        },
      },
      configurable: true,
    }),
  );
  await page.getByTestId("copy").click();
  await expect(page.getByTestId("manual-copy")).toHaveValue(/# 買い物リスト/);
});
test("別日を閲覧しても進行中の実測と元の食事を再開し、週の必要量を保つ", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install({ time: new Date("2026-12-08T03:00:00Z") });
  await page.goto("/");
  await page.getByTestId("more").click();
  await page.getByTestId("more").click();
  await page.getByTestId("preview").click();
  const cucumber = page
    .getByTestId("ingredient")
    .filter({ hasText: "きゅうり" });
  const weight = cucumber.getByRole("textbox", { name: "きゅうりの実測重量" });
  await expect(weight).toHaveValue("488");
  await weight.fill("0");
  await expect(page.getByTestId("open-cooking")).toBeDisabled();
  await expect(weight).toHaveAttribute("aria-invalid", "true");
  await weight.fill("３０５");
  const ingredients = page.locator("dl").filter({ has: weight });
  await expect(ingredients.locator("dd")).toHaveText([/g/, "5 g", "2.5 g"]);
  await expect(
    page.getByTestId("step").filter({ hasText: "レモン果汁" }).first(),
  ).toContainText("5 g");
  await ingredients.screenshot({
    path: info.outputPath("preview-weight-320.png"),
  });
  await page.getByTestId("open-cooking").click();
  await expect(page.getByRole("region", { name: "現在の操作" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "現在の操作" })).toContainText(
    "305 g",
  );
  await expect(
    page.getByRole("button", { name: "この重さで下準備を完了" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "食材の重さを修正" }).click();
  await page.getByLabel("きゅうりの実測重量").fill("366");
  await page.getByRole("button", { name: "この重さで下準備を完了" }).click();
  await expect(page.getByRole("region", { name: "現在の操作" })).toContainText(
    "6 g",
  );
  await page.getByTestId("browse-week").click();
  await page.reload();
  await expect(page.getByLabel("選択した人数")).toHaveText("4人");
  await page.getByTestId("day-2026-12-09").click();
  await page.getByTestId("open-shopping").click();
  await page.getByTestId("from").fill("2026-12-08");
  await page.getByTestId("through").fill("2026-12-08");
  await expect(
    page.getByTestId("shopping-row").filter({ hasText: "きゅうり" }),
  ).toContainText("488");
  await page.getByText("食事ごとの人数を変更").click();
  const current = page.getByRole("group", { name: "2026-12-08 夕食" });
  await expect(current.getByTestId("more")).toBeDisabled();
  await expect(current.getByTestId("fewer")).toBeDisabled();
  await page.getByTestId("back-week").click();
  await expect(page.locator(".resume-callout")).toContainText("12月8日");
  await page.getByTestId("resume").click();
  await expect(
    page.getByRole("region", { name: "投入状態の確認" }),
  ).toContainText("6 g");
});
