import { expect, it } from "vitest";
import { transition, effectivePortions } from "../../src/runtime";
import { setup, prepped, run, waiting } from "./fixture";

it.each([false, true])(
  "保留から投入済みに確定した記録を訂正できる（後続開始 %s）",
  (started) => {
    const { s, ids } = prepped(),
      stepId = ids[1];
    const held = run(s, { action: "hold", stepId });
    const confirmed = run(held, {
      action: "correct",
      observed: "added",
      stepId,
      eventId: held.events.at(-1)!.id,
    });
    const current = started
      ? run(confirmed, { action: "startStep", stepId: ids[2] })
      : confirmed;
    const eventId = confirmed.events.at(-1)!.id;
    const corrected = run(current, {
      action: "correct",
      observed: "notAdded",
      stepId,
      eventId,
    });
    expect(corrected.events.at(-1)?.operation).toMatchObject({
      eventId,
      observed: "notAdded",
    });
    expect(corrected.events).toContainEqual(confirmed.events.at(-1));
    expect(corrected.hold?.stepId).toBe(started ? stepId : undefined);
    expect(corrected.steps[stepId].state).toBe(started ? "done" : "active");
  },
);

it("重量未確定では準備を閉じず、二重開始と他セッションを拒否", () => {
  const { session, ids } = setup();
  expect(() =>
    run(session, { action: "perform", stepId: ids[0], confirmation: "切った" }),
  ).toThrow();
  const started = run(session, { action: "startStep", stepId: ids[0] });
  expect(() => run(started, { action: "startStep", stepId: ids[0] })).toThrow();
  expect(
    transition(
      started,
      { sessionId: "other", expectedVersion: 2, action: "pause" },
      0,
    ).ok,
  ).toBe(false);
});
it("実測の変更は投入まで。歴史的な量・開始時の量を保持", () => {
  const { s, ids, dishId } = prepped(),
    cmd = {
      action: "weigh",
      dishId,
      ingredientId: "cucumber",
      input: { kind: "planned" },
    } as const;
  const c = run(s, cmd);
  expect(c.weights[dishId].amounts.salt).toBe(2);
  const added = run(s, {
    action: "perform",
    stepId: ids[1],
    confirmation: "投入済み",
  });
  expect(added.events.at(-1)?.portions?.[0].amount).toBe(5);
  expect(() => run(added, cmd)).toThrow();
  expect(effectivePortions(added, s.meal.steps[2])[0].amount).toBe(2.5);
  expect(
    transition(
      added,
      { ...cmd, expectedVersion: s.version, sessionId: s.sessionId },
      0,
    ),
  ).toMatchObject({ ok: false, error: { code: "stale" } });
  expect(() =>
    run(added, {
      action: "completeStep",
      stepId: ids[1],
      confirmation: "重複",
    }),
  ).toThrow();
});
it("保留は再投入を止め、現物で未投入なら元のカードに戻れる", () => {
  const { s, ids } = prepped(),
    held = run(s, { action: "hold", stepId: ids[1] });
  expect(() =>
    run(held, { action: "perform", stepId: ids[1], confirmation: "投入" }),
  ).toThrow();
  const base = {
    action: "correct",
    stepId: ids[1],
    eventId: held.events.at(-1)!.id,
  } as const;
  const un = run(held, { ...base, observed: "unknown" });
  const ready = run(un, { ...base, observed: "notAdded" });
  expect(ready.hold).toBeUndefined();
  expect(
    run(ready, {
      action: "completeStep",
      stepId: ids[1],
      confirmation: "現物で投入済みを確認",
    }).steps[ids[1]].state,
  ).toBe("done");
  expect(() =>
    run(held, { ...base, stepId: ids[2], observed: "added" }),
  ).toThrow();
});
it("後続着手時の未投入訂正は後続を保持して保留。省略を明示して続行", () => {
  const { s, ids } = prepped(),
    added = run(s, { action: "perform", stepId: ids[1], confirmation: "投入" });
  const later = run(added, { action: "startStep", stepId: ids[2] });
  const base = {
    action: "correct",
    stepId: ids[1],
    eventId: added.events.at(-1)!.id,
  } as const;
  const held = run(later, { ...base, observed: "notAdded" });
  expect(held.hold?.stepId).toBe(ids[1]);
  for (const observed of ["added", "omitted"] as const) {
    const resolved = run(held, { ...base, observed });
    expect(resolved.hold).toBeUndefined();
    expect(resolved.steps[ids[2]].state).toBe("active");
  }
});
it("完了前の確認、依存飛ばし、空の確認を拒否する", () => {
  const { s, ids } = prepped();
  expect(() =>
    run(s, { action: "perform", stepId: ids[2], confirmation: "塩" }),
  ).toThrow();
  expect(() =>
    run(s, { action: "perform", stepId: ids[1], confirmation: "  " }),
  ).toThrow();
});
it("中断が待ち期限を変えず、満了のみでは完了しない", () => {
  const { s, ids } = waiting(),
    deadline = s.steps[ids[5]].deadline!;
  const paused = run(s, { action: "pause" });
  expect(() => run(paused, { action: "pause" })).toThrow();
  expect(() =>
    run(
      paused,
      { action: "confirmWait", stepId: ids[5], confirmation: "確認" },
      deadline,
    ),
  ).toThrow();
  const ready = run(paused, { action: "resume" }, deadline + 12);
  expect(ready.steps[ids[5]]).toEqual({ state: "waiting", deadline });
  expect(() =>
    run(
      ready,
      { action: "confirmWait", stepId: ids[5], confirmation: "確認" },
      deadline - 1,
    ),
  ).toThrow();
  const confirmed = run(
    ready,
    { action: "confirmWait", stepId: ids[5], confirmation: "確認" },
    deadline,
  );
  const finished = run(
    confirmed,
    { action: "perform", stepId: ids[6], confirmation: "盛った" },
    deadline + 1,
  );
  expect(finished.status).toBe("finished");
  expect(() => run(finished, { action: "resume" })).toThrow();
});

it("重さと下準備の完了を一度で記録し、不正な重さや重複では進めない", () => {
  const { session, ids, dishId } = setup();
  const command = {
    sessionId: session.sessionId,
    expectedVersion: session.version,
    action: "perform" as const,
    stepId: ids[0],
    confirmation: "薄切りにした",
    weight: { kind: "measured" as const, grams: 305 },
  };
  expect(
    transition(
      session,
      { ...command, weight: { kind: "measured", grams: 0 } },
      10,
    ).ok,
  ).toBe(false);
  const result = transition(session, command, 10);
  if (!result.ok) throw Error(result.error.code);
  const saved = result.value;
  expect(saved.steps[ids[0]].state).toBe("done");
  expect(saved.weights[dishId].amounts.lemon).toBe(5);
  expect(saved.events).toHaveLength(session.events.length + 1);
  expect(saved.events.at(-1)?.portions?.[0].amount).toBe(305);
  expect(transition(saved, command, 11).ok).toBe(false);
  expect(
    transition(
      saved,
      { ...command, expectedVersion: saved.version, stepId: ids[1] },
      11,
    ).ok,
  ).toBe(false);
  expect(session.weights).toEqual({});
});
