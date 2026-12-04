import { meal as multiMeal } from "../u3/fixture";
import { test, expect, type Page } from "@playwright/test";
import { build } from "esbuild";
import { sampleMeal } from "../u2/fixture";
import type * as storage from "../../src/runtime/storage";
declare global {
  interface Window {
    runtimeTest: typeof storage;
  }
}
let bundle: string;
test.beforeAll(async () => {
  const result = await build({
    entryPoints: ["src/runtime/storage.ts"],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "runtimeTest",
  });
  bundle = result.outputFiles[0].text;
});
async function open(page: Page) {
  await page.goto("/");
  await page.addScriptTag({ content: bundle });
}
test("同じ食事を2タブで同時に開始しても未完了は1件", async ({
  context,
  page,
}) => {
  const b = await context.newPage();
  await Promise.all([open(page), open(b)]);
  const attempt = (p: Page) =>
    p.evaluate(
      (meal) => window.runtimeTest.startSession(meal, 0),
      sampleMeal(),
    );
  const [x, y] = await Promise.all([attempt(page), attempt(b)]);
  expect([x.ok, y.ok].sort()).toEqual([false, true]);
  const first = x.ok ? x : y;
  if (!first.ok) throw Error();
  const other = x.ok ? y : x;
  expect(other).toMatchObject({
    ok: false,
    error: { code: "alreadyCooking", sessionId: first.value.sessionId },
  });
});
test("実測と古い版の競合を拒み、別のカタログでも開始時の状態を復元する", async ({
  page,
}) => {
  await open(page);
  const saved = await page.evaluate(async (meal) => {
    const api = window.runtimeTest,
      start = await api.startSession(meal, 0);
    if (!start.ok) throw Error();
    const cmd = { sessionId: start.value.sessionId, expectedVersion: 1 };
    const weight = await api.apply(
      {
        ...cmd,
        action: "weigh",
        ingredientId: "cucumber",
        dishId: meal.dishes[0].dishId,
        input: { kind: "measured", grams: 305 },
      },
      1,
    );
    const stale = await api.apply({ ...cmd, action: "pause" }, 2);
    return { weight, stale, id: cmd.sessionId };
  }, sampleMeal());
  expect(saved.weight.ok).toBe(true);
  expect(saved.stale).toMatchObject({ ok: false, error: { code: "stale" } });
  await open(page);
  const restored = await page.evaluate(
    (id) => window.runtimeTest.loadSession(id),
    saved.id,
  );
  expect(restored).toEqual(saved.weight);
  expect(
    await page.evaluate(
      (meal) =>
        window.runtimeTest.startSession(
          { ...meal, catalogRevision: "new-rev" },
          3,
        ),
      sampleMeal(),
    ),
  ).toMatchObject({ ok: false, error: { code: "alreadyCooking" } });
});
test("トランザクション失敗は未確定で、後で最後の成功状態を読める", async ({
  page,
}) => {
  await open(page);
  const result = await page.evaluate(async (meal) => {
    const api = window.runtimeTest,
      a = await api.startSession(meal, 0);
    if (!a.ok) throw Error();
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      this.transaction.abort();
      throw new DOMException("quota", "QuotaExceededError");
    };
    const failed = await api.apply(
      { sessionId: a.value.sessionId, expectedVersion: 1, action: "pause" },
      6,
    );
    IDBObjectStore.prototype.put = put;
    return { failed, latest: await api.loadCurrentSession() };
  }, sampleMeal());
  expect(result.failed).toMatchObject({
    ok: false,
    error: { code: "storage" },
  });
  expect(result.latest).toMatchObject({
    ok: true,
    value: { status: "cooking", version: 1 },
  });
});
test("読めない古い保存を上書きしない", async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async (meal) => {
    const api = window.runtimeTest,
      s = await api.startSession(meal, 0);
    if (!s.ok) throw Error();
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("kitchenops");
      r.onsuccess = () => {
        const t = r.result.transaction("cooking", "readwrite");
        t.objectStore("cooking").put(
          { ...s.value, schemaVersion: 77 },
          s.value.sessionId,
        );
        t.oncomplete = () => {
          r.result.close();
          resolve();
        };
        t.onabort = () => reject(t.error);
      };
    });
    return [await api.loadCurrentSession(), await api.startSession(meal, 1)];
  }, sampleMeal());
  expect(result.every((r) => !r.ok && r.error.code === "unreadable")).toBe(
    true,
  );
});
test("実IndexedDBの書込み待ちで期限をまたぐと、同じ版の主菜開始も拒否する", async ({
  page,
}) => {
  await open(page);
  const output = await page.evaluate(async (meal) => {
    const api = window.runtimeTest;
    const start = await api.startSession(meal, 0);
    if (!start.ok) throw Error();
    let s = start.value;
    const [side, main] = meal.dishes;
    const execute = async (op: import("../../src/runtime/types").Operation) => {
      const accepted = await api.apply(
        { ...op, sessionId: s.sessionId, expectedVersion: s.version },
        0,
      );
      if (!accepted.ok) throw Error(accepted.error.code);
      s = accepted.value;
    };
    await execute({
      action: "weigh",
      dishId: side.dishId,
      ingredientId: "cucumber",
      input: { kind: "planned" },
    });
    for (const step of side.steps.slice(0, -2))
      await execute({
        action: "perform",
        stepId: step.id,
        confirmation: "確認",
      });
    await execute({ action: "startWait", stepId: side.steps.at(-2)!.id });
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("kitchenops");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction("cooking", "readwrite"),
      store = tx.objectStore("cooking");
    let hold = true,
      now = 0,
      readAt = -1;
    const keep = () => {
      if (hold) store.get("current").onsuccess = keep;
    };
    keep();
    const accepted = api.apply(
      {
        action: "startStep",
        stepId: main.steps[0].id,
        expectedVersion: s.version,
        sessionId: s.sessionId,
      },
      () => {
        readAt = now;
        return now;
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    now = s.steps[side.steps.at(-2)!.id].deadline!;
    hold = false;
    const result = await accepted;
    db.close();
    const latest = await api.loadCurrentSession();
    return {
      result,
      readAt,
      expected: now,
      unchanged: latest.ok && latest.value?.version === s.version,
    };
  }, multiMeal());
  expect(output.result).toMatchObject({
    ok: false,
    error: { code: "invalid" },
  });
  expect(output.readAt).toBe(output.expected);
  expect(output.unchanged).toBe(true);
});
