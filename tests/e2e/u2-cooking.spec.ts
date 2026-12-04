import { test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  await page.goto("/preview/2/");
  await page.getByRole("button", { name: "調理を開始" }).click();
  await expect(page.getByLabel("きゅうりの実測重量")).toBeVisible();
}
async function enter(
  page: Page,
  grams: string,
  label = "この重さで下準備を完了",
) {
  await page.getByLabel("きゅうりの実測重量").fill(grams);
  await page.getByRole("button", { name: label }).click();
}
const next = (page: Page) =>
  page.getByRole("button", { name: "確認して次へ", exact: true }).click();
const add = (page: Page) =>
  page.getByRole("button", { name: "投入済み・次へ" }).click();
test("実測、投入、訂正、冷蔵タイマーを復元し調理を終える", async ({
  page,
}, info) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== "http://127.0.0.1:4173")
      external.push(r.url());
  });
  await page.clock.install({ time: new Date("2026-12-07T10:00:00Z") });
  await page.setViewportSize({ width: 320, height: 740 });
  await start(page);
  await page.getByRole("button", { name: "この重さで下準備を完了" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "0より大きい",
  );
  await page.getByLabel("きゅうりの実測重量").fill("305");
  await page.screenshot({ path: info.outputPath("weight-320.png") });
  await page.getByRole("button", { name: "この重さで下準備を完了" }).click();
  const card = page.getByRole("region", { name: "現在の操作" });
  await expect(card).toContainText("レモン果汁をボウルに入れる");
  await expect(card).toContainText("5 g");
  await page.reload();
  const recovery = page.getByRole("region", { name: "投入状態の確認" });
  await expect(recovery).toContainText("レモン果汁");
  await expect(recovery).toContainText("5 g");
  await recovery.getByRole("button", { name: "未投入を確認" }).click();
  await page.getByRole("button", { name: "食材の重さを修正" }).click();
  await expect(page.getByLabel("きゅうりの実測重量")).toHaveValue("305");
  await enter(page, "305", "実測値を確定");
  await add(page);
  await expect(card).toContainText("2.5 g");
  for (const width of [320, 360, 800, 320]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(card).toContainText("2.5 g");
    await expect(
      page.getByRole("button", { name: "投入済み・次へ" }),
    ).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("seasoning-" + width + ".png"),
    });
  }
  await page.reload();
  await expect(recovery).toContainText("2.5 g");
  await recovery.getByRole("button", { name: "不明・保留" }).click();
  await expect(
    page.getByRole("button", { name: "投入済み・次へ" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "未投入を確認" }).click();
  await add(page);
  await page.getByText("調理履歴", { exact: true }).click();
  await expect(page.locator(".history")).toContainText("305 g");
  await expect(page.locator(".history")).toContainText("2.5 g");
  await page.getByText("調理履歴", { exact: true }).click();
  await next(page);
  await next(page);
  await page.getByRole("button", { name: "待ち時間を開始" }).click();
  await expect(page.locator(".running-clock")).toBeVisible();
  await page.getByRole("button", { name: "中断する" }).click();
  await expect(
    page.getByRole("heading", { name: "調理画面を中断中" }),
  ).toBeVisible();
  await page.clock.fastForward(301000);
  await page.reload();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "確認が必要",
  );
  await expect(
    page.getByRole("heading", { name: "調理画面を中断中" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "現物を確認して再開" }).click();
  await page.getByRole("button", { name: "仕上がりを確認した" }).click();
  await next(page);
  await expect(
    page.getByRole("heading", { name: "調理が完了しました" }),
  ).toBeVisible();
  expect(external).toEqual([]);
});
test("予定量を採用でき、別タブで確定した投入は両画面から消える", async ({
  page,
  context,
}) => {
  await start(page);
  await page
    .getByRole("button", { name: "予定量 244 g で下準備を完了" })
    .click();
  const b = await context.newPage();
  await b.goto("/");
  await b.getByTestId("resume").click();
  const other = b.getByRole("region", { name: "現在の操作" });
  const recover = b.getByRole("region", { name: "投入状態の確認" });
  await expect(recover).toContainText("レモン果汁");
  await expect(recover).toContainText("4 g");
  await add(page);
  await expect(other).toContainText("塩をボウルに入れる");
  await expect(other).not.toContainText("レモン果汁");
  await b.getByRole("button", { name: "中断する" }).click();
  await expect(
    page.getByRole("heading", { name: "調理画面を中断中" }),
  ).toBeVisible();
});
test("過去の投入に対する訂正から、現物確認で再開できる", async ({ page }) => {
  await start(page);
  await enter(page, "305");
  await page.getByRole("button", { name: "投入したか不明" }).click();
  await page
    .getByRole("button", { name: "投入済みを確認", exact: true })
    .click();
  await expect(page.getByRole("region", { name: "現在の操作" })).toContainText(
    "塩をボウルに入れる",
  );
  await page.getByText("調理履歴", { exact: true }).click();
  await page.getByRole("button", { name: "投入記録を訂正" }).click();
  await page.getByRole("button", { name: "未投入を確認" }).click();
  await expect(page.getByRole("region", { name: "現在の操作" })).toContainText(
    "レモン果汁をボウルに入れる",
  );
  await add(page);
  await expect(page.getByRole("region", { name: "現在の操作" })).toContainText(
    "塩をボウルに入れる",
  );
});
for (const observed of ["投入済みを確認", "未投入を確認"] as const)
  test(
    "投入の保存失敗後に再読込とタブを開き直して現物確認する・" + observed,
    async ({ page, context }, info) => {
      await start(page);
      await enter(page, "305");
      const card = page.getByRole("region", { name: "現在の操作" });
      await expect(card).toContainText("レモン果汁をボウルに入れる");
      await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () {
          IDBObjectStore.prototype.put = put;
          window.dispatchEvent(new Event("focus"));
          const channel = new BroadcastChannel("kitchenops-cooking");
          channel.postMessage({});
          channel.close();
          this.transaction.abort();
          throw new DOMException("save failed", "QuotaExceededError");
        };
      });
      await add(page);
      await expect(page.locator("main").getByRole("alert")).toContainText(
        "現物",
      );
      await expect(card).toHaveCount(0);
      await page.reload();
      await expect(
        page.getByRole("region", { name: "投入状態の確認" }),
      ).toContainText("5 g");
      await expect(card).toHaveCount(0);
      await page.close();
      const reopened = await context.newPage();
      await reopened.setViewportSize({ width: 320, height: 740 });
      await reopened.goto("/");
      await reopened.getByTestId("resume").click();
      const recovery = reopened.getByRole("region", { name: "投入状態の確認" });
      await expect(recovery).toContainText("レモン果汁は投入済みですか");
      await expect(recovery).toContainText("5 g");
      await expect(
        reopened.getByRole("button", { name: "投入済み・次へ" }),
      ).toHaveCount(0);
      await expect(
        reopened.getByText("レモン果汁をボウルに入れる", { exact: true }),
      ).not.toBeVisible();
      await reopened.screenshot({ path: info.outputPath("resume-320.png") });
      await recovery.getByRole("button", { name: observed }).click();
      const current = reopened.getByRole("region", { name: "現在の操作" });
      if (observed === "未投入を確認") {
        await expect(current).toContainText("レモン果汁をボウルに入れる");
        await add(reopened);
      }
      await expect(current).toContainText("塩をボウルに入れる");
      await expect(current).toContainText("2.5 g");
    },
  );
