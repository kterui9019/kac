import { it, expect, vi, afterEach } from "vitest";
import { session, meal } from "./fixture";
import { run } from "../u2/fixture";
import { requests } from "../u2/idb-fixture";
import { selectNext } from "../../src/scheduler";
import { transition } from "../../src/runtime";
import {
  apply,
  loadCurrentSession,
  startSession,
} from "../../src/runtime/storage";
import type { Command, Session, Operation } from "../../src/runtime/types";
function wait() {
  let s = session();
  const [side, main] = s.meal.dishes;
  s = run(
    s,
    {
      action: "weigh",
      dishId: side.dishId,
      ingredientId: "cucumber",
      input: { kind: "measured", grams: 305 },
    },
    0,
  );
  for (const step of side.steps.slice(0, -2))
    s = run(s, { action: "perform", stepId: step.id, confirmation: "確認" }, 0);
  return {
    s: run(s, { action: "startWait", stepId: side.steps.at(-2)!.id }, 0),
    side,
    main,
  };
}
const cmd = (s: Session, op: Operation): Command => ({
  ...op,
  sessionId: s.sessionId,
  expectedVersion: s.version,
});
afterEach(() => vi.unstubAllGlobals());
it("複数品を単一スナップショットで開始して復帰する", async () => {
  requests();
  const m = meal();
  const started = await startSession(m, () => 123);
  expect(started.ok).toBe(true);
  m.dishes[0].name = "別の名前";
  expect(await loadCurrentSession()).toEqual(started);
});
it("単品で足りない専有・共有器具の料理は保存しない", async () => {
  requests();
  const m = meal();
  m.kitchen.resources.board = 0;
  expect(await startSession(m, 0)).toMatchObject({
    ok: false,
    error: { message: expect.stringContaining("まな板") },
  });
  expect(await loadCurrentSession()).toEqual({ ok: true, value: null });
});
it("保存が最新版を取得してから時計を読み、版が同じでも期限後の開始を拒む", async () => {
  const { records } = requests(),
    { s, main } = wait();
  records.set("current", s.sessionId);
  records.set(s.sessionId, s);
  let now = 0;
  const clock = vi.fn(() => now);
  const pending = apply(
    cmd(s, { action: "startStep", stepId: main.steps[0].id }),
    clock,
  );
  now = 300000;
  expect(clock).not.toHaveBeenCalled();
  expect(await pending).toMatchObject({ ok: false });
  expect(clock).toHaveBeenCalledOnce();
  expect(await loadCurrentSession()).toEqual({ ok: true, value: s });
});
it("主菜の短作業を開始した後は重複開始・未開始の一括完了を拒む", () => {
  const { s, main } = wait();
  const op = { action: "startStep", stepId: main.steps[0].id } as const;
  expect(
    transition(s, cmd(s, { ...op, action: "perform", confirmation: "済" }), 0)
      .ok,
  ).toBe(false);
  const active = run(s, op, 0);
  expect(transition(active, cmd(active, op), 0).ok).toBe(false);
  expect(selectNext(active.meal, active, 300000).current).toBe("continue");
  expect(
    selectNext(
      active.meal,
      run(
        active,
        { action: "completeStep", stepId: op.stepId, confirmation: "作業済" },
        300000,
      ),
      300000,
    ).current,
  ).toBe("confirm");
});
it("別料理の保留と期限到達が重なっても加熱の確認を記録できる", () => {
  const { s: waiting, side, main } = wait();
  let s = waiting;
  for (const step of main.steps.slice(0, 3)) {
    s = run(s, { action: "startStep", stepId: step.id }, 0);
    s = run(
      s,
      { action: "completeStep", stepId: step.id, confirmation: "確認" },
      0,
    );
  }
  const heat = main.steps[3],
    salt = side.steps[2];
  s = run(s, { action: "startStep", stepId: heat.id }, 0);
  const entry = s.events.find(
    (e) => "stepId" in e.operation && e.operation.stepId === salt.id,
  )!;
  s = run(
    s,
    {
      action: "correct",
      stepId: salt.id,
      eventId: entry.id,
      observed: "notAdded",
    },
    300000,
  );
  expect(s.hold?.stepId).toBe(salt.id);
  const checked = run(
    s,
    {
      action: "confirmWait",
      stepId: side.steps.at(-2)!.id,
      confirmation: "冷蔵庫から取り出した",
      safeInterruption: true,
    },
    300000,
  );
  expect(checked.steps[heat.id]).toEqual(s.steps[heat.id]);
  expect(checked.hold).toEqual(s.hold);
  expect(
    transition(
      s,
      cmd(s, {
        action: "confirmWait",
        stepId: side.steps.at(-2)!.id,
        confirmation: "確認",
      }),
      300000,
    ).ok,
  ).toBe(false);
  s = run(
    s,
    { action: "completeStep", stepId: heat.id, confirmation: "火を止めた" },
    300000,
  );
  s = run(
    s,
    {
      action: "confirmWait",
      stepId: side.steps.at(-2)!.id,
      confirmation: "確認",
    },
    300000,
  );
  expect(selectNext(s.meal, s, 300000).stepId).toBe(salt.id);
  expect(s.hold).toBeDefined();
});
it("料理を切り替えても同じ材料IDの実測調整を混同しない", () => {
  const { s, main } = wait();
  const m = main.steps[1];
  expect(m.ingredients.find((i) => i.id === "salt")?.amount).toBe(2.4);
  expect(Object.values(s.weights)[0].amounts.salt).toBe(2.5);
});
it("未投入への訂正が確認期限と競合したら、期限確認後に現物を再確認して再開する", () => {
  const { s: chilling, side, main } = wait();
  let s = chilling;
  for (const step of main.steps.slice(0, 2)) {
    s = run(s, { action: "startStep", stepId: step.id }, 0);
    s = run(
      s,
      { action: "completeStep", stepId: step.id, confirmation: "完了" },
      0,
    );
  }
  const stepId = main.steps[1].id,
    eventId = s.events.at(-1)!.id;
  const op = {
    action: "correct",
    observed: "notAdded",
    eventId,
    stepId,
  } as const;
  const held = run(s, op, 300000);
  expect(held.hold?.stepId).toBe(stepId);
  expect(held.steps[stepId].state).toBe("done");
  const confirmed = run(
    held,
    {
      action: "confirmWait",
      stepId: side.steps.at(-2)!.id,
      confirmation: "仕上がりを確認",
    },
    300000,
  );
  const released = run(confirmed, op, 300000);
  expect(released.hold).toBeUndefined();
  expect(released.steps[stepId].state).toBe("active");
});

it("訂正から計量を再開する際も監視タイマーの分まで確保する", () => {
  const { s: initial, main } = wait();
  let s = initial;
  const measure = main.steps[1];
  measure.timerSeconds = 100;
  for (const x of main.steps.slice(0, 2)) {
    s = run(s, { action: "startStep", stepId: x.id }, 0);
    s = run(
      s,
      { action: "completeStep", stepId: x.id, confirmation: "確認" },
      0,
    );
  }
  const op = {
    action: "correct",
    stepId: measure.id,
    eventId: s.events.at(-1)!.id,
    observed: "notAdded",
  } as const;
  expect(run(s, op, 170001).hold?.stepId).toBe(measure.id);
  expect(run(s, op, 170000).steps[measure.id].state).toBe("active");
});
