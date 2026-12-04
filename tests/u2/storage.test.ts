import { afterEach, expect, it, vi } from "vitest";
import {
  apply,
  loadCurrentSession,
  loadSession,
  startSession,
  watchSessions,
} from "../../src/runtime/storage";
import { setup, waiting, run } from "./fixture";

// Deterministic request completion for storage error-path tests. The browser suite exercises native locking and abort.
import { requests } from "./idb-fixture";
afterEach(() => vi.unstubAllGlobals());
it("途中参加と識別子での読出しは同じ開始時の食事を返す", async () => {
  requests();
  const { meal } = setup();
  expect(await loadCurrentSession()).toEqual({ ok: true, value: null });
  const a = await startSession(meal, 50);
  if (!a.ok) throw Error();
  expect(await startSession(meal, 60)).toEqual({
    ok: false,
    error: { code: "alreadyCooking", sessionId: a.value.sessionId },
  });
  expect(await loadSession(a.value.sessionId)).toEqual(a);
  expect(await loadCurrentSession()).toEqual(a);
});
it("書込み後は同じ版を使えず、保持された重さとイベントが一致する", async () => {
  const { records } = requests(),
    { session: s, dishId } = setup();
  records.set("current", s.sessionId);
  records.set(s.sessionId, s);
  const cmd = {
    sessionId: s.sessionId,
    expectedVersion: 1,
    action: "weigh",
    dishId,
    ingredientId: "cucumber",
    input: { kind: "measured", grams: 305 },
  } as const;
  const result = await apply(cmd, 1);
  expect(result).toMatchObject({
    ok: true,
    value: { weights: { [dishId]: { amounts: { salt: 2.5 } } } },
  });
  expect(await apply(cmd, 1)).toMatchObject({
    ok: false,
    error: { code: "stale" },
  });
  expect(await loadCurrentSession()).toEqual(result);
});
it("プレビュー実測は調理開始と同時に保存し、復元後も予定量と区別する", async () => {
  requests();
  const { meal, dishId } = setup();
  for (const invalid of [{ [dishId]: 0 }, { unknown: 305 }]) {
    expect(await startSession(meal, 20, invalid)).toMatchObject({
      ok: false,
      error: { code: "invalid" },
    });
    expect(await loadCurrentSession()).toEqual({ ok: true, value: null });
  }
  const started = await startSession(meal, 21, { [dishId]: 305 });
  expect(started).toMatchObject({
    ok: true,
    value: {
      version: 1,
      weights: {
        [dishId]: {
          kind: "measured",
          amounts: { cucumber: 305, lemon: 5, salt: 2.5 },
        },
      },
    },
  });
  expect(await startSession(meal, 22, { [dishId]: 122 })).toMatchObject({
    ok: false,
    error: { code: "alreadyCooking" },
  });
  expect(await loadCurrentSession()).toEqual(started);
  expect(meal.dishes[0].portions.find((i) => i.id === "cucumber")?.amount).toBe(
    244,
  );
});
it("調理が終了すると現在キーだけを除き、履歴は個別に取得できる", async () => {
  const { records } = requests(),
    { s, ids } = waiting(),
    due = s.steps[ids[5]].deadline!;
  const ready = run(
    s,
    { action: "confirmWait", stepId: ids[5], confirmation: "確認" },
    due,
  );
  records.set("current", s.sessionId);
  records.set(s.sessionId, ready);
  const last = await apply(
    {
      sessionId: s.sessionId,
      expectedVersion: ready.version,
      action: "perform",
      stepId: ids[6],
      confirmation: "盛った",
    },
    due + 50,
  );
  expect(last).toMatchObject({ ok: true, value: { status: "finished" } });
  expect(await loadCurrentSession()).toEqual({ ok: true, value: null });
  expect(await loadSession(s.sessionId)).toEqual(last);
  expect(
    await apply(
      { action: "pause", sessionId: s.sessionId, expectedVersion: 1 },
      1,
    ),
  ).toMatchObject({ ok: false, error: { code: "stale" } });
});
it("記録の破損は空の調理として扱わず、上書きしない", async () => {
  const { records } = requests(),
    { session, meal } = setup();
  records.set("current", session.sessionId);
  for (const invalid of [
    undefined,
    { ...session, schemaVersion: 8 },
    { ...session, meal: { ...meal, dishes: [{}] } },
    { ...session, steps: {} },
    { ...session, events: [{ at: 0, operation: { action: "startSession" } }] },
  ]) {
    records.set(session.sessionId, invalid);
    expect(await loadCurrentSession()).toMatchObject({
      ok: false,
      error: { code: "unreadable" },
    });
    expect(await startSession(meal, 22)).toMatchObject({
      ok: false,
      error: { code: "unreadable" },
    });
    expect(records.get(session.sessionId)).toEqual(invalid);
  }
});
it("破損した参照と読出しエラーを区別する", async () => {
  const { records, denyReads } = requests();
  records.set("current", {});
  expect(await loadCurrentSession()).toMatchObject({
    ok: false,
    error: { code: "unreadable" },
  });
  denyReads();
  expect(await loadCurrentSession()).toMatchObject({
    ok: false,
    error: { code: "storage" },
  });
});
it("保存成功後だけ確定した版を通知し、通知を購読解除できる", async () => {
  const delivered = vi.fn(),
    post = vi.fn(),
    close = vi.fn();
  class Channel {
    onmessage: (() => void) | null = null;
    constructor() {
      created.push(this);
    }
    postMessage = post;
    close = close;
  }
  const created: Channel[] = [];
  vi.stubGlobal("BroadcastChannel", Channel);
  requests();
  const stop = watchSessions(delivered);
  const { meal } = setup();
  await startSession(meal, 0);
  expect(post).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }));
  created[0].onmessage?.();
  expect(delivered).toHaveBeenCalledOnce();
  stop();
  expect(close).toHaveBeenCalledTimes(2);
});
