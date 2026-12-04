import { expect, it } from "vitest";
import { selectNext } from "../../src/scheduler";
import { setup, prepped, waiting, run } from "./fixture";
it("最初の実行可能な工程を決定する", () => {
  const { session, ids } = setup();
  expect(selectNext(session.meal, session, 0)).toMatchObject({
    current: "start",
    stepId: ids[0],
    due: [],
  });
});
it("進行中の作業を継続する", () => {
  const { s, ids } = prepped();
  const active = run(s, { action: "startStep", stepId: ids[1] });
  expect(selectNext(s.meal, active, 0)).toMatchObject({
    current: "continue",
    activeId: ids[1],
  });
});
it("待ちと期限確認を境界で切り替える", () => {
  const { s, ids } = waiting();
  const due = s.steps[ids[5]].deadline!;
  expect(selectNext(s.meal, s, due - 1)).toMatchObject({
    current: "blocked",
    due: [],
  });
  expect(selectNext(s.meal, s, due)).toMatchObject({
    current: "confirm",
    due: [ids[5]],
  });
});
it("保留と中断にも理由を返す", () => {
  const { s, ids } = prepped();
  const held = run(s, { action: "hold", stepId: ids[1] });
  expect(selectNext(s.meal, held, 0).reason).toContain("保留");
  expect(selectNext(s.meal, run(s, { action: "pause" }), 0).reason).toContain(
    "中断",
  );
});
it("監視が必要な加熱は満了してもactiveのまま", () => {
  const { session, ids } = setup();
  session.meal.steps[0].action = "heat";
  session.meal.steps[0].timerSeconds = 10;
  const active = run(session, { action: "startStep", stepId: ids[0] }, 0);
  expect(selectNext(active.meal, active, 10000)).toMatchObject({
    current: "continue",
    due: [ids[0]],
    activeId: ids[0],
  });
});
it("依存が解決しない場合と終了を区別する", () => {
  const { session } = setup();
  session.meal.steps[0].dependsOn = [session.meal.steps[1].id];
  expect(selectNext(session.meal, session, 0).reason).toContain("先行");
  session.status = "finished";
  expect(selectNext(session.meal, session, 0).current).toBe("finished");
});
