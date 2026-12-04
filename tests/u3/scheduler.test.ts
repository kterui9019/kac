import { it, expect } from "vitest";
import { session } from "./fixture";
import { selectNext } from "../../src/scheduler";
function chilling() {
  const s = session(),
    [side, main] = s.meal.dishes;
  const chill = side.steps.at(-2)!;
  for (const step of side.steps) {
    if (step.id === chill.id) break;
    s.steps[step.id] = { state: "done" };
  }
  s.steps[chill.id] = { state: "waiting", deadline: 70000 };
  s.meal.policy.overlapMarginSeconds = 10;
  return { s, side, main, chill, next: (at = 0) => selectNext(s.meal, s, at) };
}
it("残り70秒に推定60秒と余裕10秒が入る。61秒・未設定は待機", () => {
  const { s, main, next } = chilling(),
    first = s.meal.steps.find((x) => x.id === main.steps[0].id)!;
  expect(next().stepId).toBe(first.id);
  first.estimatedSeconds = 61;
  expect(next().reason).toContain("期限");
  delete first.estimatedSeconds;
  expect(next().reason).toContain("未設定");
});
it("待機中のまな板を占有し、確認完了まで解放しない", () => {
  const { s, main, chill, next } = chilling();
  chill.resources.board = 1;
  expect(next().reason).toContain("まな板");
  expect(next(70000).stepId).toBe(chill.id);
  s.steps[chill.id] = { state: "done" };
  expect(next().stepId).not.toBe(main.steps[0].id);
});
it("同じ料理内での専有と共有を二重計上しない", () => {
  const { s, main, next } = chilling();
  main.exclusiveResources.board = 1;
  expect(next().stepId).toBe(main.steps[0].id);
  expect(s.meal.kitchen.resources.board).toBe(1);
});
it("互いの専有器具を後で使う料理の同時開始を遅らせる", () => {
  const { s, side, main, next } = chilling();
  s.meal.kitchen.resources.bowl = 1;
  side.steps.at(-1)!.resources.pan = 1;
  main.steps.at(-1)!.resources.bowl = 1;
  expect(next().reason).toContain("互い");
  delete main.steps.at(-1)!.resources.bowl;
  expect(next().stepId).toBe(main.steps[0].id);
});
it("複数待ちの最短期限を使用し、同時刻の確認は献立順", () => {
  const { s, chill, main, next } = chilling(),
    other = main.steps[0];
  Object.assign(other, {
    mode: "wait",
    overlapSafe: true,
    safetyNote: "冷蔵",
    timerSeconds: 1,
    completion: "確認",
  });
  s.steps[other.id] = { state: "waiting", deadline: 5000 };
  const extra = {
    ...other,
    id: "third/short",
    dishId: "third",
    resources: {},
    mode: "active" as const,
    estimatedSeconds: 50,
    dependsOn: [],
  };
  s.meal.dishes.push({
    ...main,
    dishId: "third",
    exclusiveResources: {},
    steps: [extra],
  });
  s.meal.steps.push(extra);
  s.steps[extra.id] = { state: "pending" };
  expect(next().reason).toContain("期限");
  expect(next(5000).stepId).toBe(other.id);
  expect(next(70000).due).toEqual([other.id, chill.id]);
  s.steps[other.id].deadline = 70000;
  expect(next(70000).due).toEqual([chill.id, other.id]);
});
it("監視中の作業と期限の両方を保持し、安全な完了を優先する", () => {
  const { s, chill, main, next } = chilling();
  s.steps[main.steps[0].id] = { state: "active" };
  expect(next(70000)).toMatchObject({
    current: "continue",
    stepId: main.steps[0].id,
    due: [chill.id],
  });
  expect(next(70000).reason).toContain("安全");
});
it("冷蔵前は同じ料理を続け、当該料理の計量が終わってから加熱する", () => {
  const s = session(),
    [side, main] = s.meal.dishes;
  s.steps[side.steps[0].id] = { state: "done" };
  expect(selectNext(s.meal, s, 0).stepId).toBe(side.steps[1].id);
  for (const x of side.steps) s.steps[x.id] = { state: "done" };
  expect(selectNext(s.meal, s, 0).stepId).toBe(main.steps[0].id);
});

it.each([
  [10, 600, "blocked"],
  [10, 60, "start"],
  [10, 61, "blocked"],
  [60, 10, "start"],
  [61, 10, "blocked"],
  [undefined, 60, "blocked"],
] as const)(
  "監視加熱の見積%s秒・タイマー%s秒を余裕込み残り70秒で判定",
  (estimated, timer, current) => {
    const { s, main, next } = chilling(),
      heat = main.steps.find((step) => step.action === "heat")!;
    for (const step of main.steps) {
      if (step.id === heat.id) break;
      s.steps[step.id] = { state: "done" };
    }
    heat.estimatedSeconds = estimated;
    heat.timerSeconds = timer;
    expect(next()).toMatchObject({
      current,
      ...(current === "start" && { stepId: heat.id }),
    });
    if (current === "start") expect(next(1).current).toBe("blocked");
  },
);
