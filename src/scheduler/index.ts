import type { CompiledMeal, Step } from "../domain/types";
import type { Progress, SessionEvent } from "../runtime/types";
import { begun, resourceConflict } from "./resources";

export type Guidance = {
  current:
    "start" | "continue" | "startWait" | "confirm" | "blocked" | "finished";
  stepId?: string;
  activeId?: string;
  due: string[];
  reason?: string;
  progress: { dishId: string; done: number; total: number }[];
  overlap: boolean;
};
export function fitsBeforeDeadline(
  step: Step,
  remainingMs: number,
  marginSeconds: number,
) {
  if (step.estimatedSeconds === undefined) return false;
  return (
    (Math.max(step.estimatedSeconds, step.timerSeconds ?? 0) + marginSeconds) *
      1000 <=
    remainingMs
  );
}
export function selectNext(
  meal: CompiledMeal,
  p: Progress & { events?: SessionEvent[] },
  nowMs: number,
): Guidance {
  const state = (s: Step) => p.steps[s.id];
  const dishOrder = new Map(meal.dishes.map((d, i) => [d.dishId, i]));
  const stable = (a: Step, b: Step) =>
    dishOrder.get(a.dishId)! - dishOrder.get(b.dishId)! ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const active = meal.steps.find((s) => state(s).state === "active");
  const timed = meal.steps
    .filter(
      (s) =>
        state(s).deadline !== undefined &&
        ["waiting", "active"].includes(state(s).state),
    )
    .sort((a, b) => state(a).deadline! - state(b).deadline! || stable(a, b));
  const due = timed.filter((s) => state(s).deadline! <= nowMs).map((s) => s.id);
  const waiting = timed.filter((s) => state(s).state === "waiting");
  const common = {
    due,
    activeId: active?.id,
    overlap: waiting.length > 0,
    progress: meal.dishes.map((d) => ({
      dishId: d.dishId,
      done: d.steps.filter((s) => state(s).state === "done").length,
      total: d.steps.length,
    })),
  };
  const answer = (
    current: Guidance["current"],
    stepId?: string,
    reason?: string,
  ): Guidance => ({ ...common, current, stepId, reason });
  if (p.status === "finished") return answer("finished");
  if (p.status === "paused")
    return answer(
      "blocked",
      undefined,
      "中断中です。現物とタイマーを確認してください",
    );
  if (active && active.id !== p.hold?.stepId)
    return answer(
      "continue",
      active.id,
      due.some((id) => id !== active.id)
        ? "安全に作業を止めて、期限に達した料理を確認してください"
        : undefined,
    );
  const dueWait = waiting.find((s) => due.includes(s.id));
  if (dueWait) return answer("confirm", dueWait.id);
  if (p.hold)
    return answer("blocked", p.hold.stepId, "投入状態の確認を保留しています");
  const underway = meal.dishes.filter((d) => begun(d, p));
  const previous = p.events?.findLast(
    (e) =>
      "stepId" in e.operation &&
      !["correct", "hold"].includes(e.operation.action),
  )?.operation;
  const last =
    previous && "stepId" in previous
      ? meal.steps.find((s) => s.id === previous.stepId)
      : undefined;
  const rank = (s: Step) =>
    ["prepare", "measure"].includes(s.action) ? 0 : s.mode === "wait" ? 1 : 2;
  const continuity = (s: Step) =>
    s.dishId === last?.dishId ? (s.phaseId === last.phaseId ? 0 : 1) : 2;
  const candidates = meal.steps
    .filter(
      (s) =>
        state(s).state === "pending" &&
        s.dependsOn.every((id) => p.steps[id].state === "done"),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) || continuity(a) - continuity(b) || stable(a, b),
    );
  const reasons: string[] = [];
  for (const s of candidates) {
    if (
      !waiting.length &&
      underway.length &&
      !underway.some((d) => d.dishId === s.dishId)
    )
      continue;
    const conflict = resourceConflict(meal, p, s);
    if (conflict) {
      reasons.push(conflict);
      continue;
    }
    if (
      waiting.length &&
      !waiting.every(
        (w) => w.overlapSafe && w.safetyNote && w.completion && w.timerSeconds,
      )
    ) {
      reasons.push("安全に並行できる待ち工程を確認できません");
      continue;
    }
    if (waiting.length && s.mode === "active") {
      if (s.estimatedSeconds === undefined) {
        reasons.push("次の作業の所要時間が未設定です");
        continue;
      }
      if (
        !fitsBeforeDeadline(
          s,
          state(waiting[0]).deadline! - nowMs,
          meal.policy.overlapMarginSeconds,
        )
      ) {
        reasons.push("次の作業は確認期限までに収まりません");
        continue;
      }
    }
    return answer(s.mode === "wait" ? "startWait" : "start", s.id);
  }
  return answer(
    "blocked",
    waiting[0]?.id,
    reasons[0] ??
      (waiting.length
        ? "タイマー満了後に仕上がりを確認します"
        : "先行工程の完了を待っています"),
  );
}
