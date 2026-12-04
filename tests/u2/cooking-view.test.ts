import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import { CookingView } from "../../src/app/cooking-view";
import { setup, waiting, prepped, run } from "./fixture";
import type { Session } from "../../src/runtime/types";
const html = (session: Session, now = 0) =>
  renderToStaticMarkup(
    createElement(CookingView, {
      session,
      now,
      checkAddition: null,
      observe: () => {},
      disabled: false,
      act: () => {},
      onClose: () => {},
    }),
  );
it("食塩相当量の根拠がない調味料の投入量と塩分の未確認表示を区別する", () => {
  const { s, ids } = prepped();
  const sauce = s.meal.steps[1];
  sauce.ingredients[0] = { ...sauce.ingredients[0], name: "醤油" };
  expect(html(s)).toContain("醤油");
  expect(html(s)).toContain("食塩相当量は未確認");
  expect(html(s)).not.toContain("0.8%");
  const salt = run(s, {
    action: "perform",
    stepId: ids[1],
    confirmation: "投入済み",
  });
  expect(html(salt)).toContain("2.5 g");
  expect(html(setup().session)).not.toContain("食塩相当量は未確認");
});
it("実測入力と予定量の採用を区別し、料理名と分量を読み取れる", () => {
  const { session } = setup();
  expect(html(session)).toContain("予定量 244 g で下準備を完了");
  expect(html(session)).toContain("きゅうりの実測重量");
  expect(html(session)).toContain(session.meal.dishes[0].name);
});
it("最初の投入後には重量編集を終了し、履歴に当時の値を残す", () => {
  const { s, ids } = prepped();
  expect(html(s)).toContain("食材の重さを修正");
  const added = run(s, {
    action: "perform",
    stepId: ids[1],
    confirmation: "投入済み",
  });
  expect(html(added)).not.toContain("食材の重さを修正");
  expect(html(added)).toContain("2.5 g");
  expect(html(added)).toContain("5 g");
  expect(html(added)).toContain("投入記録を訂正");
});
it("保留した調味料には現物確認を表示する", () => {
  const { s, ids } = prepped();
  const out = html(run(s, { action: "hold", stepId: ids[1] }));
  expect(out).toContain("投入済みを確認");
  expect(out).not.toContain("投入済み・次へ");
});
it("冷蔵待ちの満了前後と確認猶予を文章で示す", () => {
  const { s, ids } = waiting(),
    due = s.steps[ids[5]].deadline!;
  s.meal.steps[5].checkWithinSeconds = 1;
  expect(html(s, due - 1000)).toContain("残り 0:01");
  expect(html(s, due)).toContain("仕上がりを確認した");
  expect(html(s, due + 2000)).toContain("確認猶予を過ぎました");
  const paused = run(s, { action: "pause" });
  expect(html(paused, due + 2000)).toContain("現物を確認して再開");
});
it("加熱開始、開始済み加熱と終了の案内を表示する", () => {
  const { session, meal, ids } = setup();
  session.meal.steps[0].action = "heat";
  session.meal.steps[0].appliance = {
    resource: "bistro",
    setting: "指定モード",
  };
  delete meal.dishes[0].weightAdjustment;
  delete session.meal.dishes[0].weightAdjustment;
  expect(html(session)).toContain("加熱を開始した");
  const a = run(session, { action: "startStep", stepId: ids[0] });
  expect(html(a)).toContain("指定モード");
  expect(html(a)).toContain("仕上がりを確認した");
  expect(html(a)).not.toContain("確認して次へ");
  expect(html({ ...a, status: "finished" })).toContain("調理が完了しました");
});
