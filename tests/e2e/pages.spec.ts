import { expect, test } from "@playwright/test";
import { appRoot } from "../../src/app-path";

test("公開パスでホームとプレビューを直接開き、同じ範囲でオフライン利用できる", async ({
  page,
  context,
  request,
}) => {
  expect((await request.get("/")).status()).toBe(404);
  await page.goto(appRoot + "kitchenops.svg");
  await page.evaluate(() => caches.open("kitchenops-static-v1-neighbor"));
  const outside: string[] = [];
  context.on("request", (req) => {
    const url = new URL(req.url());
    if (!url.pathname.startsWith(appRoot)) outside.push(url.href);
  });
  await page.goto(appRoot);
  await expect(page.getByRole("heading", { name: "週間献立" })).toBeVisible();
  await expect(page.getByTestId("offline-status")).toHaveText(
    "オフラインで利用できます",
  );
  expect(
    await page.evaluate(
      async () => new URL((await navigator.serviceWorker.ready).scope).pathname,
    ),
  ).toBe(appRoot);
  expect(
    await page.evaluate(() => caches.has("kitchenops-static-v1-neighbor")),
  ).toBe(true);
  const manifestURL = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  expect(manifestURL).toBe(appRoot + "manifest.webmanifest");
  const manifest = await (await request.get(manifestURL!)).json();
  expect(manifest).toMatchObject({
    id: appRoot,
    start_url: appRoot,
    scope: appRoot,
  });
  for (const icon of manifest.icons) {
    expect(icon.src.startsWith(appRoot)).toBe(true);
    expect((await request.get(icon.src)).ok()).toBe(true);
  }
  await context.setOffline(true);
  await page.goto(appRoot + "preview/2/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "主菜と副菜の献立",
  );
  await page.goto(appRoot);
  await page.getByTestId("day-2026-12-08").click();
  await page.getByTestId("preview").click();
  await expect(page.getByRole("button", { name: "調理を開始" })).toBeVisible();
  expect(outside).toEqual([]);
});
