import { test, expect, type Page } from "@playwright/test";
async function chillSide(page: Page) {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const card = page.getByRole("region", { name: "現在の操作" });
  await click("調理を開始");
  await page.getByLabel("きゅうりの実測重量").fill("305");
  await click("この重さで下準備を完了");
  await expect(card).toContainText("5 g");
  await click("投入済み・次へ");
  await expect(card).toContainText("2.5 g");
  await click("投入済み・次へ");
  await click("確認して次へ");
  await click("確認して次へ");
  await click("待ち時間を開始");
}
test("副菜の冷蔵待ちに主菜を進め、加熱中断・再開と両料理の現物確認を行う", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByTestId("day-2026-12-08").click();
  await page.getByTestId("preview").click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = async (name: string) => button(name).click();
  const card = page.getByRole("region", { name: "現在の操作" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "主菜と副菜",
  );
  await expect(page.locator(".overview")).toContainText("木綿豆腐");
  await page.screenshot({ path: info.outputPath("multi-preview-360.png") });
  await chillSide(page);
  await expect(card).toContainText("木綿豆腐");
  await expect(page.locator(".running-clock")).toContainText("きゅうり");
  for (const width of [320, 360, 800]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(card).toContainText("300 g");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(button("この作業を開始")).toBeInViewport();
    await page.screenshot({
      path: info.outputPath("overlap-" + width + ".png"),
    });
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await click("この作業を開始");
  await click("確認して次へ");
  await click("この作業を開始");
  await expect(card).toContainText("2.4 g");
  await click("投入済み・次へ");
  await click("この作業を開始");
  await click("投入済み・次へ");
  await click("加熱タイマーを開始");
  await expect(card.getByRole("heading")).toHaveText("加熱中");
  await expect(button("確認して次へ")).toHaveCount(0);
  await expect(button("仕上がりを確認した")).toBeHidden();
  await expect(card).toContainText("中火");
  await click("中断する");
  await page.clock.fastForward(301000);
  await page.reload();
  await expect(
    page.getByRole("alert").filter({ hasText: "きゅうり" }),
  ).toContainText("期限から");
  await click("現物を確認して再開");
  await expect(card).toContainText("中火");
  await expect(
    page.getByRole("alert").filter({ hasText: "きゅうり" }),
  ).toContainText("木綿豆腐");
  await page.screenshot({ path: info.outputPath("timers-360.png") });
  await page.getByText("作業を安全に中断して確認する", { exact: true }).click();
  await click("安全に中断し、仕上がりを確認した");
  await expect(card).toContainText("中火");
  await expect(page.locator("main").getByRole("alert")).toHaveCount(1);
  await click("仕上がりを確認した");
  await click("確認して次へ");
  await click("確認して次へ");
  await expect(
    page.getByRole("heading", { name: "調理が完了しました" }),
  ).toBeVisible();
  await page.getByText("調理履歴", { exact: true }).click();
  await expect(page.locator(".history")).toContainText("2.5 g");
  await expect(page.locator(".history")).toContainText("2.4 g");
});

test("期限に収まらない場合は確認予定を表示し、開始済みの冷蔵操作を繰り返さない", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.clock.install();
  await page.goto("/");
  await page.getByTestId("day-2026-12-08").click();
  await page.getByTestId("preview").click();
  await chillSide(page);
  await expect(page.locator(".running-clock")).toContainText("きゅうり");
  await page.clock.fastForward(245000);
  const waiting = page.getByRole("region", { name: "待機中" });
  await expect(waiting.getByRole("heading")).toHaveText(
    "次の作業は確認期限までに収まりません",
  );
  await expect(waiting).toContainText("きゅうりの塩レモン和え");
  await expect(waiting).toContainText(/確認予定.*あと 0:/);
  await expect(waiting).toContainText("冷蔵庫から取り出し");
  await expect(page.getByRole("region", { name: "現在の操作" })).toHaveCount(0);
  await expect(
    page.getByText("小鉢に移す前に、冷蔵庫で味をなじませる", { exact: true }),
  ).not.toBeVisible();
  await expect(waiting).toBeInViewport();
  await page.screenshot({ path: info.outputPath("wait-320.png") });
  await page.clock.fastForward(60000);
  await expect(
    page.getByRole("button", { name: "仕上がりを確認した" }),
  ).toBeVisible();
  await expect(waiting).toHaveCount(0);
});
