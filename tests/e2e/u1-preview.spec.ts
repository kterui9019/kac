import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { CompiledMeal } from "../../src/domain/types";
test("静的HTMLに料理名・工程・実分量が入る", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:4173/preview/2/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "きゅうりの塩レモン和え",
  );
  await expect(page.getByTestId("step")).toHaveCount(7);
  await expect(page.getByTestId("ingredient").last()).toHaveText(/塩\s*2 g/);
  await ctx.close();
});
for (const n of [2, 4])
  test(n + "人分のブラウザーとCLIで全量と単位が一致", async ({ page }) => {
    const meal: CompiledMeal = JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "scripts/catalog.ts",
          "meal",
          "--servings",
          String(n),
        ],
        { encoding: "utf8" },
      ),
    );
    await page.goto("/preview/" + n + "/");
    const rows = page.getByTestId("ingredient");
    const dish = meal.dishes.find((d) => d.recipeId === "lemon-cucumber")!;
    const portions = dish.portions;
    await expect(rows).toHaveCount(portions.length);
    for (const [index, item] of portions.entries()) {
      await expect(rows.nth(index).locator("dt")).toHaveText(item.name);
      if (item.id === dish.weightAdjustment?.sourceIngredientId) {
        await expect(rows.nth(index).getByRole("textbox")).toHaveValue(
          String(item.amount),
        );
        await expect(rows.nth(index).locator("dd span")).toHaveText(item.unit);
        continue;
      }
      await expect(rows.nth(index).locator("dd")).toHaveText(
        item.amount + " " + item.unit,
      );
    }
  });
test("3画面幅で警告と工程が折り返され、横方向にはみ出さない", async ({
  page,
}, testInfo) => {
  await page.goto("/preview/5/");
  for (const width of [320, 360, 800, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("main").getByRole("status")).toContainText(
      "2〜4人",
    );
    await expect(page.getByTestId("step")).toHaveCount(7);
    const overflow = await page.evaluate(() => {
      return Array.from(
        document.querySelectorAll<HTMLElement>(
          "main, h1, h2, h3, dd, dt, [role=status], [data-testid=step]",
        ),
      ).some(
        (el) =>
          el.scrollWidth > el.clientWidth + 1 ||
          el.getBoundingClientRect().right > innerWidth + 1,
      );
    });
    expect(overflow).toBe(false);
  }
  await page.goto("/");
  for (const width of [320, 360, 800]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({
      path: testInfo.outputPath("preview-" + width + ".png"),
    });
  }
});
test("入力のHTML風テキストはそのまま読める", async ({ page }) => {
  await page.goto("/preview/5/");
  const card = page.getByTestId("step").first();
  await expect(card).toContainText("<em>試験用の文字列</em>");
  await expect(card.locator("em")).toHaveCount(0);
});
test("外部通信なしで手順に移動できる", async ({ page }) => {
  const unexpected: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (
      u.origin !== "http://127.0.0.1:4173" ||
      !(
        u.pathname === "/" ||
        u.pathname.startsWith("/_next/static/") ||
        [
          "/favicon.ico",
          "/kitchenops.svg",
          "/kitchenops-192.png",
          "/kitchenops-512.png",
          "/manifest.webmanifest",
          "/sw.js",
        ].includes(u.pathname)
      )
    )
      unexpected.push(u.href);
  });
  await page.goto("/");
  await page.getByTestId("preview").click();
  await page.getByTestId("steps-link").click();
  await expect(page).toHaveURL(/#steps$/);
  expect(unexpected).toEqual([]);
});
