import type { CompiledDish, CompiledMeal, Step } from "../domain/types";
import { resourceConflict } from "../scheduler/resources";
import { fitsBeforeDeadline, selectNext } from "../scheduler";
import { calculateWeight } from "./weight";
import type {
  Command,
  Operation,
  Outcome,
  Session,
  SessionEvent,
} from "./types";

function requireCondition(value: unknown, reason: string): asserts value {
  if (!value) throw new Error(reason);
}

export function initialSession(
  meal: CompiledMeal,
  sessionId: string,
  nowMs: number,
  measuredGrams: Record<string, number> = {},
): Session {
  const weights: Session["weights"] = {};
  for (const [dishId, grams] of Object.entries(measuredGrams)) {
    const dish = meal.dishes.find((d) => d.dishId === dishId);
    requireCondition(
      dish?.weightAdjustment,
      "実測に対応した料理を選んでください",
    );
    weights[dishId] = calculateWeight(
      dish,
      dish.weightAdjustment.sourceIngredientId,
      {
        kind: "measured",
        grams,
      },
    );
  }
  const event: SessionEvent = {
    id: "1",
    at: nowMs,
    operation: Object.keys(weights).length
      ? { action: "startSession", measuredGrams: { ...measuredGrams } }
      : { action: "startSession" },
    description: "調理開始",
  };
  return {
    schemaVersion: 1,
    sessionId,
    version: 1,
    status: "cooking",
    meal: structuredClone(meal),
    steps: Object.fromEntries(
      meal.steps.map((s) => [s.id, { state: "pending" }]),
    ),
    weights,
    events: [event],
  };
}

export function effectivePortions(session: Session, step: Step) {
  const amounts = session.weights[step.dishId]?.amounts;
  return step.ingredients.map((p) => ({
    ...p,
    amount: amounts?.[p.id] ?? p.amount,
  }));
}

export function canWeigh(session: Session, dish: CompiledDish): boolean {
  const spec = dish.weightAdjustment;
  if (!spec || session.status !== "cooking" || session.hold) return false;
  const source = dish.steps.find((s) =>
    s.take?.includes(spec.sourceIngredientId),
  )!;
  // A correction never unlocks seasoning already logged as added.
  const locked = session.events.some(
    (e) =>
      "stepId" in e.operation &&
      (e.operation.action === "completeStep" ||
        e.operation.action === "perform" ||
        (e.operation.action === "correct" &&
          e.operation.observed === "added")) &&
      dish.steps.some(
        (s) =>
          s.id === (e.operation as { stepId: string }).stepId &&
          s.take?.some((id) => spec.scaledIngredientIds.includes(id)),
      ),
  );
  return (
    !locked &&
    source.dependsOn.every((id) => session.steps[id].state === "done")
  );
}

export function latestIngredientRecord(session: Session, stepId: string) {
  return session.events.findLast(
    ({ operation }) =>
      "stepId" in operation &&
      operation.stepId === stepId &&
      (["perform", "completeStep", "hold"].includes(operation.action) ||
        (operation.action === "correct" &&
          (operation.observed === "added" ||
            operation.observed === "omitted"))),
  );
}

function correction(
  session: Session,
  step: Step,
  op: Extract<Operation, { action: "correct" }>,
  nowMs: number,
) {
  const prior = session.events.find((e) => e.id === op.eventId);
  requireCondition(
    prior &&
      "stepId" in prior.operation &&
      prior.operation.stepId === step.id &&
      step.action === "measure",
    "訂正する投入記録を確認してください",
  );
  requireCondition(
    !session.hold ||
      (session.hold.eventId === prior.id && session.hold.stepId === step.id),
    "先に保留中の投入を確認してください",
  );
  // Earlier snapshots can reference the original confirmation after a correction.
  const original = session.events.findLast(
    (e) =>
      "stepId" in e.operation &&
      e.operation.stepId === step.id &&
      ["perform", "completeStep", "hold"].includes(e.operation.action),
  );
  requireCondition(
    original?.id === prior.id ||
      latestIngredientRecord(session, step.id)?.id === prior.id,
    "最新の投入記録を選んでください",
  );
  const dish = session.meal.dishes.find((d) => d.dishId === step.dishId)!;
  const later = dish.steps.slice(
    dish.steps.findIndex((s) => s.id === step.id) + 1,
  );
  const started = later.some((s) => session.steps[s.id].state !== "pending");
  if (op.observed === "unknown" || (op.observed === "notAdded" && started)) {
    session.hold = { stepId: step.id, eventId: prior.id };
    return op.observed === "unknown"
      ? "投入状態を保留"
      : "未投入を確認。後続工程の現物確認が必要";
  }
  const unavailable =
    session.meal.steps.some(
      (x) =>
        x.id !== step.id &&
        (session.steps[x.id].state === "active" ||
          (session.steps[x.id].state === "waiting" &&
            !fitsBeforeDeadline(
              step,
              session.steps[x.id].deadline! - nowMs,
              session.meal.policy.overlapMarginSeconds,
            ))),
    ) || !!resourceConflict(session.meal, session, step);
  if (op.observed === "notAdded" && unavailable) {
    session.hold = { stepId: step.id, eventId: prior.id };
    return "未投入を確認。進行中の作業または器具を確認してください";
  }
  requireCondition(
    op.observed === "added" ||
      op.observed === "notAdded" ||
      (op.observed === "omitted" && started && session.hold),
    "現物と後続工程を確認してください",
  );
  delete session.hold;
  session.steps[step.id] = {
    state: op.observed === "notAdded" ? "active" : "done",
  };
  return {
    added: "現物で投入済みを確認",
    notAdded: "現物で未投入を確認",
    omitted: "この調味料を省いたことを確認",
  }[op.observed];
}

export function transition(
  previous: Session,
  { sessionId, expectedVersion, ...op }: Command,
  nowMs: number,
): Outcome<Session> {
  if (expectedVersion !== previous.version)
    return {
      ok: false,
      error: {
        code: "stale",
        message: "別の操作が確定しました。最新の記録を確認してください",
      },
    };
  try {
    requireCondition(
      sessionId === previous.sessionId &&
        previous.status !== "finished" &&
        Number.isSafeInteger(nowMs),
      "この調理の操作を受け付けられません",
    );
    const s = {
      ...previous,
      steps: { ...previous.steps },
      weights: { ...previous.weights },
      events: [...previous.events],
      version: previous.version + 1,
    };
    const event: SessionEvent = {
      id: String(s.version),
      at: nowMs,
      operation: op,
      description: "",
    };
    const guidance = selectNext(s.meal, s, nowMs);
    if (op.action === "pause" || op.action === "resume") {
      requireCondition(
        op.action === "pause" ? s.status === "cooking" : s.status === "paused",
        "すでにこの状態です",
      );
      s.status = op.action === "pause" ? "paused" : "cooking";
      event.description =
        s.status === "paused" ? "調理画面を中断" : "現物を確認して再開";
    } else if (op.action === "weigh") {
      const dish = s.meal.dishes.find((d) => d.dishId === op.dishId);
      requireCondition(
        dish &&
          canWeigh(s, dish) &&
          (s.meal.dishes.length === 1 ||
            (s.meal.steps.find((x) => x.id === guidance.stepId)?.dishId ===
              dish.dishId &&
              ["start", "continue"].includes(guidance.current))),
        "最初の調味料投入前に重さを確定してください",
      );
      const measurement = calculateWeight(dish, op.ingredientId, op.input);
      s.weights[dish.dishId] = measurement;
      const ingredient = dish.portions.find((p) => p.id === op.ingredientId)!;
      event.description =
        ingredient.name +
        (op.input.kind === "planned" ? "の予定量を採用" : "の実測を確定");
      event.portions = [
        { ...ingredient, amount: measurement.amounts[ingredient.id] },
      ];
    } else if ("stepId" in op) {
      requireCondition(s.status === "cooking", "中断中です");
      const step = s.meal.steps.find((step) => step.id === op.stepId);
      requireCondition(step, "対象工程がありません");
      const progress = s.steps[step.id];
      if (op.action === "correct") {
        event.description = correction(s, step, op, nowMs);
        event.portions =
          priorPortions(previous, op.eventId) ?? effectivePortions(s, step);
      } else {
        const interruptCheck =
          op.action === "confirmWait" &&
          op.safeInterruption === true &&
          guidance.current === "continue" &&
          progress.state === "waiting" &&
          guidance.due.find((id) => s.steps[id].state === "waiting") ===
            step.id;
        requireCondition(
          interruptCheck ||
            (guidance.stepId === step.id && guidance.current !== "blocked"),
          "現在の操作を確認してください",
        );
        if (op.action === "confirmNotAdded") {
          requireCondition(
            step.action === "measure" &&
              ["start", "continue"].includes(guidance.current),
            "現在の調味料の現物を確認してください",
          );
          s.steps[step.id] = { state: "active" };
          event.description = "現物で未投入を確認";
          event.portions = effectivePortions(s, step);
        } else if (op.action === "hold") {
          requireCondition(
            step.action === "measure" &&
              ["pending", "active"].includes(progress.state),
            "現在の投入だけを保留できます",
          );
          s.hold = { stepId: step.id, eventId: event.id };
          event.description = "投入したか不明・現物確認を保留";
        } else if (op.action === "startStep" || op.action === "startWait") {
          requireCondition(
            guidance.current ===
              (op.action === "startStep" ? "start" : "startWait"),
            "この工程を開始できません",
          );
          s.steps[step.id] = {
            state: op.action === "startStep" ? "active" : "waiting",
            ...(step.timerSeconds !== undefined && {
              deadline: nowMs + step.timerSeconds * 1000,
            }),
          };
          event.description =
            op.action === "startWait" ? "待ち時間を開始" : "作業を開始";
        } else {
          const permitted =
            (op.action === "perform" &&
              guidance.current === "start" &&
              !guidance.overlap &&
              !step.timerSeconds &&
              step.action !== "heat") ||
            (op.action === "completeStep" && guidance.current === "continue") ||
            (op.action === "confirmWait" &&
              (guidance.current === "confirm" || interruptCheck));
          requireCondition(
            permitted && "confirmation" in op && op.confirmation.trim(),
            "画面の工程と仕上がりを確認してください",
          );
          const dish = s.meal.dishes.find((d) => d.dishId === step.dishId)!;
          if ("weight" in op && op.weight) {
            const source = dish.weightAdjustment?.sourceIngredientId;
            requireCondition(
              source &&
                step.action === "prepare" &&
                step.take?.includes(source) &&
                canWeigh(s, dish),
              "この下準備では重さを記録できません",
            );
            s.weights[dish.dishId] = calculateWeight(dish, source, op.weight);
          }
          if (
            dish.weightAdjustment &&
            step.take?.includes(dish.weightAdjustment.sourceIngredientId)
          )
            requireCondition(
              s.weights[dish.dishId],
              "実測か予定量を確定してください",
            );
          s.steps[step.id] = { state: "done" };
          event.description = op.confirmation;
          event.portions = effectivePortions(s, step);
        }
      }
    } else throw new Error("未対応の操作です");
    s.events.push(event);
    if (
      !s.hold &&
      s.meal.steps.every((step) => s.steps[step.id].state === "done")
    )
      s.status = "finished";
    return { ok: true, value: s };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "invalid",
        message: error instanceof Error ? error.message : "無効な操作です",
      },
    };
  }
}

function priorPortions(session: Session, eventId: string) {
  return session.events.find((e) => e.id === eventId)?.portions;
}
