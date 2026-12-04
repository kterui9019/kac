import { it, expect, vi } from "vitest";
import { CookingController } from "../../src/runtime/controller";
import { prepped, run, setup } from "./fixture";
import type { Outcome, Session } from "../../src/runtime/types";

it("保存済みの未確定投入は復帰後の再読込や中断を経ても、現物確認だけを受け付ける", async () => {
  const { api, c } = arrange();
  const { s, ids } = prepped();
  const stepId = ids[1];
  const paused = run(s, { action: "pause" });
  api.loadCurrentSession.mockResolvedValue({ ok: true, value: paused });
  await c.reload();
  expect(c.snapshot().checkAddition).toBe(stepId);
  api.apply.mockResolvedValueOnce({
    ok: true,
    value: run(paused, { action: "resume" }),
  });
  await c.act({ action: "resume" });
  await c.act({ action: "perform", stepId, confirmation: "投入済み" });
  expect(api.apply).toHaveBeenCalledTimes(1);
  api.apply.mockResolvedValueOnce({
    ok: true,
    value: run(s, { action: "confirmNotAdded", stepId }),
  });
  await c.act({ action: "observeAddition", stepId, observed: "notAdded" });
  expect(c.snapshot().checkAddition).toBeNull();
  expect(c.snapshot().session?.steps[stepId].state).toBe("active");
  expect(c.snapshot().session?.events.at(-1)?.description).toBe(
    "現物で未投入を確認",
  );
});

it.each(["保存失敗", "応答不明"])(
  "画面復帰・別タブ通知と%sが重なっても現物確認まで投入を止める",
  async (mode) => {
    const { c, api, meal, session } = arrange();
    await c.reload();
    await c.act({ action: "startSession", meal });
    let finish!: () => void;
    api.apply.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          finish = () =>
            mode === "保存失敗"
              ? resolve({
                  ok: false,
                  error: { code: "storage", message: "保存に失敗" },
                })
              : reject(new Error("結果不明"));
        }),
    );
    api.loadCurrentSession.mockResolvedValue({ ok: true, value: session });
    const op = {
      action: "perform",
      stepId: meal.steps[1].id,
      confirmation: "投入済み",
    } as const;
    const pending = c.act(op);
    await c.reload();
    await c.reload();
    expect(c.snapshot().busy).toBe(true);
    await c.act(op);
    expect(api.apply).toHaveBeenCalledTimes(1);
    finish();
    await pending;
    await c.reload();
    expect(c.snapshot().error).not.toBe("");
    await c.act(op);
    expect(api.apply).toHaveBeenCalledTimes(1);
    await c.reload(true);
    expect(c.snapshot().error).toBe("");
  },
);

function arrange() {
  const { session, meal } = setup();
  const api = {
    loadCurrentSession: vi
      .fn<() => Promise<Outcome<Session | null>>>()
      .mockResolvedValue({ ok: true, value: null }),
    startSession: vi.fn().mockResolvedValue({ ok: true, value: session }),
    apply: vi.fn().mockResolvedValue({
      ok: true,
      value: { ...session, version: 2, status: "paused" },
    }),
    loadSession: vi.fn().mockResolvedValue({ ok: true, value: session }),
  };
  const c = new CookingController(api, () => 123);
  return { api, c, session, meal };
}
it("保存成功後だけ新しい版を表示し、完了後はプレビューへ戻る", async () => {
  const { api, c, meal } = arrange();
  const listener = vi.fn(),
    off = c.subscribe(listener);
  await c.reload();
  await c.act({ action: "startSession", meal });
  await c.act({ action: "pause" });
  expect(api.apply).toHaveBeenCalledWith(
    { action: "pause", sessionId: "s", expectedVersion: 1 },
    expect.any(Function),
  );
  expect(c.snapshot().session?.status).toBe("paused");
  expect(listener).toHaveBeenCalled();
  off();
  api.apply.mockResolvedValueOnce({
    ok: true,
    value: { ...c.snapshot().session, status: "finished" },
  });
  await c.act({ action: "resume" });
  c.closeFinished();
  expect(c.snapshot().session).toBe(null);
});
it("未完了の競合はそのセッションを開き直す", async () => {
  const { c, api, meal } = arrange();
  api.startSession.mockResolvedValueOnce({
    ok: false,
    error: { code: "alreadyCooking", sessionId: "s" },
  });
  await c.reload();
  await c.act({ action: "startSession", meal });
  expect(api.loadSession).toHaveBeenCalledWith("s");
});
it("未確定な変更後、最新の記録と現物を確認するまで送信を止める", async () => {
  const { api, c, session, meal } = arrange();
  await c.reload();
  await c.act({ action: "startSession", meal });
  api.apply.mockResolvedValueOnce({
    ok: false,
    error: { code: "stale", message: "最新を確認" },
  });
  api.loadCurrentSession.mockResolvedValue({ ok: true, value: session });
  await c.act({ action: "pause" });
  expect(c.snapshot().error).toBe("最新を確認");
  await c.act({ action: "pause" });
  expect(api.apply).toHaveBeenCalledTimes(1);
  await c.reload(true);
  expect(c.snapshot().error).toBe("");
});
it("保存の読込みに失敗したら新しいセッションを開始しない", async () => {
  const { api, c, meal } = arrange();
  api.loadCurrentSession.mockResolvedValue({
    ok: false,
    error: { code: "storage", message: "再読込" },
  });
  await c.reload();
  await c.act({ action: "startSession", meal });
  expect(api.startSession).not.toHaveBeenCalled();
  expect(c.snapshot().error).toBe("再読込");
});
it("遅れて届く古い読み取りが書込み通知後の版を上書きしない", async () => {
  const { api, c, session } = arrange();
  let resolve!: (v: Outcome<Session | null>) => void;
  api.loadCurrentSession
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValueOnce({ ok: true, value: session });
  const old = c.reload();
  await c.reload();
  resolve({ ok: true, value: null });
  await old;
  expect(c.snapshot().session).toEqual(session);
});
it("完了後の通知は完了セッションを読み直す", async () => {
  const { api, c, session, meal } = arrange();
  await c.reload();
  await c.act({ action: "startSession", meal });
  api.loadSession.mockResolvedValueOnce({
    ok: true,
    value: { ...session, status: "finished" },
  });
  await c.reload();
  expect(c.snapshot().session?.status).toBe("finished");
});
