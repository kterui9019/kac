import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { createServer } from "node:http";
import {
  cpSync,
  existsSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  mkdirSync,
} from "node:fs";
import { resolve, join, extname, sep } from "node:path";
import type { AddressInfo } from "node:net";
import { pwaFiles } from "../../scripts/pwa";
import { appRoot, basePath } from "../../src/app-path";
import type { Session } from "../../src/runtime/types";
import { finishedSession } from "../u5/fixture";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
async function ready(p: Page) {
  await expect(p.getByTestId("offline-status")).toHaveText(
    "オフラインで利用できます",
  );
}
async function current(p: Page): Promise<Session> {
  return p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("kitchenops");
      req.onsuccess = () => resolve(req.result);
    });
    try {
      return await new Promise<Session>((resolve) => {
        const store = db.transaction("cooking").objectStore("cooking");
        const ptr = store.get("current");
        ptr.onsuccess = () => {
          const req = store.get(ptr.result);
          req.onsuccess = () => resolve(req.result);
        };
      });
    } finally {
      db.close();
    }
  });
}
async function start(p: Page, url = appRoot) {
  await p.goto(url);
  await ready(p);
  await p.getByTestId("day-2026-12-08").click();
  await p.getByTestId("preview").click();
  await click(p, "調理を開始");
}
async function chillAndPause(p: Page) {
  await p.getByLabel("きゅうりの実測重量").fill("305");
  await click(p, "この重さで下準備を完了");
  await click(p, "投入済み・次へ");
  await click(p, "投入済み・次へ");
  await click(p, "確認して次へ");
  await click(p, "確認して次へ");
  await click(p, "待ち時間を開始");
  await click(p, "中断する");
  return current(p);
}
async function finishAfterDeadline(p: Page) {
  await click(p, "現物を確認して再開");
  await click(p, "仕上がりを確認した");
  await click(p, "確認して次へ"); // 副菜を盛る
  await click(p, "確認して次へ"); // 主菜の豆腐を切る
  await click(p, "投入済み・次へ");
  await click(p, "投入済み・次へ");
  await click(p, "加熱タイマーを開始");
  await expect(p.getByRole("heading", { name: "加熱中" })).toBeVisible();
  await p.clock.fastForward(181000);
  await click(p, "仕上がりを確認した");
  await click(p, "確認して次へ");
  await expect(
    p.getByRole("heading", { name: "調理が完了しました" }),
  ).toBeVisible();
}
async function savedFile(p: Page, name: string) {
  const receiving = p.waitForEvent("download");
  await click(p, name);
  return readFileSync((await (await receiving).path())!, "utf8");
}

test("週間献立→2品調理→オフライン中断復帰→振り返りの保存と出力", async ({
  page,
  context,
}, info) => {
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(appRoot);
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await page.getByTestId("day-2026-12-08").click();
  await page.getByTestId("preview").click();
  await click(page, "調理を開始");
  const before = await chillAndPause(page);
  await page.clock.fastForward(301000);
  await page.reload();
  const after = await current(page);
  expect(after).toEqual(before);
  const alert = page.getByRole("alert").filter({ hasText: "期限から" });
  await expect(alert).toContainText("きゅうり");
  for (const width of [320, 768, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(alert).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await finishAfterDeadline(page);
  expect(new URL(page.url()).pathname).toBe(appRoot);
  await click(page, "振り返りを記録");
  const target = page.getByLabel("対象の料理");
  const dish = before.meal.dishes.find((d) => d.recipeId === "tofu-steak")!;
  await target.selectOption(dish.dishId);
  await page
    .getByRole("combobox", { name: "味", exact: true })
    .selectOption("濃い");
  await page.getByLabel("作りやすさ").selectOption("ふつう");
  await page.getByLabel("分量間違い").check();
  await page.getByLabel("対象の工程").selectOption(dish.steps[0].id);
  await page.getByLabel("メモ").fill("次回は豆腐を量る\n家庭の記録");
  await page.setViewportSize({ width: 768, height: 820 });
  await expect(page.getByLabel("メモ")).toHaveValue(/家庭の記録/);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.screenshot({
    path: info.outputPath("feedback-form-320.png"),
    fullPage: true,
  });
  await click(page, "振り返りを保存");
  await expect(
    page.getByRole("region", { name: "保存済みの振り返り" }),
  ).toContainText("家庭の記録");
  await page.reload();
  await expect(target).toHaveValue(dish.dishId);
  const json = JSON.parse(await savedFile(page, "JSONを保存"));
  expect(json).toMatchObject({
    recipeId: dish.recipeId,
    stepId: dish.steps[0].id,
    catalogRevision: before.meal.catalogRevision,
    sessionId: before.sessionId,
  });
  const md = await savedFile(page, "Markdownを保存");
  for (const s of [
    json.recipeId,
    json.stepId,
    json.catalogRevision,
    "家庭の記録",
  ])
    expect(md).toContain(s);
  await page.screenshot({
    path: info.outputPath("feedback-saved-320.png"),
    fullPage: true,
  });
  await click(page, "週間献立へ戻る");
  await expect(page.getByRole("heading", { name: "週間献立" })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(appRoot);
});

test("未評価で終了でき、保存失敗時の入力と別タブで確定した評価を保つ", async ({
  page,
  context,
}) => {
  await page.goto(appRoot);
  await ready(page);
  const done = finishedSession();
  await page.evaluate(async (s) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("kitchenops");
      req.onsuccess = () => resolve(req.result);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("cooking", "readwrite");
        tx.objectStore("cooking").put(s, s.sessionId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, done);
  const route = appRoot + "#finished/" + done.sessionId;
  await page.goto(route);
  await click(page, "週間献立へ戻る");
  await expect(page.getByRole("heading", { name: "週間献立" })).toBeVisible();
  await page.goto(route);
  await click(page, "振り返りを記録");
  await page.getByLabel("メモ").fill("入力を維持");
  const other = await context.newPage();
  await other.goto(route);
  await click(other, "振り返りを記録");
  await other.getByLabel("メモ").fill("別タブ");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
      throw new DOMException("保存失敗", "QuotaExceededError");
    };
  });
  await click(page, "振り返りを保存");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("メモ")).toHaveValue("入力を維持");
  await click(page, "振り返りを保存");
  await expect(
    page.getByRole("region", { name: "保存済みの振り返り" }),
  ).toContainText("入力を維持");
  await expect(
    other.getByRole("region", { name: "保存済みの振り返り" }),
  ).toContainText("入力を維持");
  await expect(
    other.getByRole("button", { name: "振り返りを保存" }),
  ).toHaveCount(0);
});

// Serve two independently hashed static packages on one origin. Only the old
// package's catalog payload changes. Both run the actual built application and worker.
async function releases(info: TestInfo) {
  const old = info.outputPath("old-package"),
    modern = resolve(basePath ? "out" : "out-e2e");
  mkdirSync(old, { recursive: true });
  cpSync(modern, old, { recursive: true });
  const files = readdirSync(old, { recursive: true, encoding: "utf8" }).filter(
    (f) => statSync(join(old, f)).isFile(),
  );
  const rev = JSON.parse(
    readFileSync("generated/catalog.json", "utf8"),
  ).catalogRevision;
  for (const file of files.filter(
    (f) => f.endsWith(".html") || f.endsWith(".txt"),
  )) {
    const path = join(old, file);
    const text = readFileSync(path, "utf8")
      .replaceAll(rev, "previous-fixture-revision")
      .replaceAll(
        "きゅうりを洗い、薄い輪切りにする",
        "旧版の工程・きゅうりを薄く切る",
      )
      .replaceAll("豆腐とトマトの煮込み", "旧版の豆腐料理")
      .replaceAll(/244(?=,\\*"id\\*":\\*"cucumber)/g, "233");
    writeFileSync(path, text);
  }
  for (const [path, body] of pwaFiles(old, files))
    writeFileSync(join(old, path), body);
  let root = old,
    failed = false;
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://local");
    if (!url.pathname.startsWith(appRoot)) {
      res.writeHead(404).end();
      return;
    }
    let path = resolve(
      root,
      "./" + decodeURIComponent(url.pathname.slice(appRoot.length)),
    );
    if (path !== root && !path.startsWith(root + sep)) {
      res.writeHead(404).end();
      return;
    }
    if (existsSync(path) && statSync(path).isDirectory())
      path = join(path, "index.html");
    if (
      !existsSync(path) ||
      (failed && url.pathname === appRoot + "kitchenops.svg")
    ) {
      res.writeHead(404).end();
      return;
    }
    const mime: Record<string, string> = {
      ".js": "application/javascript",
      ".html": "text/html",
      ".webmanifest": "application/manifest+json",
      ".css": "text/css",
      ".svg": "image/svg+xml",
    };
    res.writeHead(200, {
      "content-type": mime[extname(path)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(readFileSync(path));
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    url: "http://127.0.0.1:" + (server.address() as AddressInfo).port + appRoot,
    modern: (fail: boolean) => {
      root = modern;
      failed = fail;
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
async function update(p: Page) {
  return p.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return new Promise<string>((resolve, reject) => {
      reg.addEventListener(
        "updatefound",
        () => {
          const w = reg.installing!;
          w.addEventListener("statechange", () => {
            if (w.state === "installed" || w.state === "redundant")
              resolve(w.state);
          });
        },
        { once: true },
      );
      reg.update().catch(reject);
    });
  });
}
for (const failed of [false, true])
  test(
    failed
      ? "新世代の必須資産が失敗しても旧版の期限をオフライン復元"
      : "新しいカタログでも開始時の分量・工程・リビジョンを使う",
    async ({ page, context }, info) => {
      const server = await releases(info);
      try {
        await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
        await start(page, server.url);
        await expect(
          page.getByText("旧版の工程・きゅうりを薄く切る", { exact: true }),
        ).toBeVisible();
        const before = await chillAndPause(page);
        expect(before.meal.catalogRevision).toBe("previous-fixture-revision");
        expect(
          before.meal.dishes[0].portions.find((p) => p.id === "cucumber")
            ?.amount,
        ).toBe(233);
        server.modern(failed);
        expect(await update(page)).toBe(failed ? "redundant" : "installed");
        if (!failed) {
          await page.goto("about:blank");
          await page.goto(server.url);
          await expect(page.getByTestId("day-2026-12-07")).toContainText(
            "豆腐とトマトの煮込み",
          );
          await page.getByTestId("resume").click();
        }
        await context.setOffline(true);
        await page.clock.fastForward(301000);
        await page.reload();
        await expect(
          page.getByRole("alert").filter({ hasText: "期限から" }),
        ).toBeVisible();
        expect(await current(page)).toEqual(before);
        if (!failed) {
          await finishAfterDeadline(page);
          await click(page, "振り返りを記録");
          await click(page, "振り返りを保存");
          const file = JSON.parse(await savedFile(page, "JSONを保存"));
          expect(file.catalogRevision).toBe("previous-fixture-revision");
          expect(file.stepId).toBeUndefined();
          await click(page, "週間献立へ戻る");
        }
      } finally {
        server.close();
      }
    },
  );
