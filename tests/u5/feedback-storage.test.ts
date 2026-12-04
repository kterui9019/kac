import { it, expect, afterEach, vi } from "vitest";
import { requests } from "../u2/idb-fixture";
import { waiting } from "../u2/fixture";
import { finishedSession } from "./fixture";
import {
  loadSession,
  recordFeedback,
  loadCurrentSession,
  startSession,
} from "../../src/runtime/storage";
import { savedFeedback } from "../../src/runtime/feedback";
afterEach(() => vi.unstubAllGlobals());
function initialize(s = finishedSession()) {
  const db = requests();
  db.records.set(s.sessionId, s);
  return {
    db,
    s,
    input: { dishId: s.meal.dishes[0].dishId, categories: [], note: "記録" },
  };
}
it("旧形式は未評価として開く", async () => {
  const { s } = initialize();
  const r = await loadSession(s.sessionId);
  expect(r.ok && savedFeedback(r.value)).toEqual([]);
});
it("終了済みの料理を保存し、再読込する", async () => {
  const { s, input } = initialize();
  const f = await recordFeedback(s.sessionId, s.version, input);
  const r = await loadSession(s.sessionId);
  expect(f.ok && r.ok && savedFeedback(r.value)).toEqual([f.ok && f.value]);
  expect(r.ok && r.value.events.length).toBe(s.version + 1);
});
it("古い版や二重保存を拒否する", async () => {
  const { s, input } = initialize();
  expect((await recordFeedback(s.sessionId, s.version, input)).ok).toBe(true);
  for (const v of [s.version, s.version + 1])
    expect(await recordFeedback(s.sessionId, v, input)).toMatchObject({
      ok: false,
      error: { code: "stale" },
    });
});
it("進行中と不明なセッションを拒否する", async () => {
  const { s, input } = initialize(waiting().s);
  expect((await recordFeedback(s.sessionId, s.version, input)).ok).toBe(false);
  expect((await recordFeedback("absent", s.version, input)).ok).toBe(false);
});
it("保存に失敗したら元の版を保持する", async () => {
  const { s, input, db } = initialize();
  db.denyReads();
  expect(await recordFeedback(s.sessionId, s.version, input)).toMatchObject({
    ok: false,
    error: { code: "storage" },
  });
  expect(db.records.get(s.sessionId)).toEqual(s);
});
it("次の調理が始まっても以前の振り返りを保存できる", async () => {
  const { s, input } = initialize();
  const next = await startSession(s.meal);
  expect((await recordFeedback(s.sessionId, s.version, input)).ok).toBe(true);
  expect(await loadCurrentSession()).toEqual(next);
});
