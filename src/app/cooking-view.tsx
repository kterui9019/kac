"use client";
import { useState } from "react";
import { FinishFeedback } from "./finish-feedback";
import { selectNext } from "../scheduler";
import {
  canWeigh,
  effectivePortions,
  latestIngredientRecord,
} from "../runtime";
import type { WeightInput } from "../runtime/weight";
import type { Operation, Session } from "../runtime/types";
import type { CompiledDish, Step } from "../domain/types";
import { equipmentNames, unitNames } from "./labels";

type Props = {
  session: Session;
  now: number;
  checkAddition: string | null;
  observe: (stepId: string, observed: "added" | "notAdded" | "unknown") => void;
  disabled: boolean;
  act: (op: Operation) => void;
  onClose: () => void;
};
const time = (ms: number) =>
  new Date(ms).toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  });
function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
const amount = (n: number) => Number(n.toPrecision(12)).toString();

function WeightForm({
  session,
  dish,
  disabled,
  act,
  close,
  prep,
}: {
  session: Session;
  dish: CompiledDish;
  disabled: boolean;
  act: Props["act"];
  close: () => void;
  prep?: Extract<Operation, { action: "perform" | "completeStep" }>;
}) {
  const id = dish.weightAdjustment!.sourceIngredientId,
    ingredient = dish.portions.find((p) => p.id === id)!;
  const [text, setText] = useState(
    session.weights[dish.dishId]?.kind === "measured"
      ? String(session.weights[dish.dishId].amounts[id])
      : "",
  );
  const [error, setError] = useState("");
  function submit(input: WeightInput) {
    act(
      prep
        ? { ...prep, weight: input }
        : {
            action: "weigh",
            dishId: dish.dishId,
            ingredientId: id,
            input,
          },
    );
    close();
  }
  return (
    <div className="weight-box">
      <label htmlFor="grams">{ingredient.name}の実測重量</label>
      <div className="gram-input">
        <input
          id="grams"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={text}
          placeholder={String(ingredient.amount)}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          aria-invalid={!!error}
        />
        <span>g</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <button
        className="primary"
        disabled={disabled}
        onClick={() => {
          const grams = Number(text);
          if (!text.trim() || !Number.isFinite(grams) || grams <= 0) {
            setError("0より大きい重さをgで入力してください");
            return;
          }
          submit({ kind: "measured", grams });
        }}
      >
        {prep ? "この重さで下準備を完了" : "実測値を確定"}
      </button>
      <button disabled={disabled} onClick={() => submit({ kind: "planned" })}>
        予定量 {ingredient.amount} g {prep ? "で下準備を完了" : "を使う"}
      </button>
    </div>
  );
}
function mainOperation(
  step: Step,
  current: ReturnType<typeof selectNext>["current"],
  overlap: boolean,
): { label: string; operation: Operation } | null {
  const stepId = step.id,
    confirmation =
      step.completion ??
      (step.action === "measure" ? "投入済み" : "作業を確認");
  if (current === "startWait")
    return {
      label: "待ち時間を開始",
      operation: { action: "startWait", stepId },
    };
  if (current === "confirm")
    return {
      label: "仕上がりを確認した",
      operation: { action: "confirmWait", stepId, confirmation },
    };
  if (
    current === "start" &&
    (overlap || step.timerSeconds || step.action === "heat")
  )
    return {
      label:
        step.action === "heat"
          ? step.timerSeconds
            ? "加熱タイマーを開始"
            : "加熱を開始した"
          : step.timerSeconds
            ? "タイマーを開始"
            : "この作業を開始",
      operation: { action: "startStep", stepId },
    };
  if (current === "start" || current === "continue")
    return {
      label:
        step.action === "heat"
          ? "仕上がりを確認した"
          : step.action === "measure"
            ? "投入済み・次へ"
            : "確認して次へ",
      operation: {
        action: current === "start" ? "perform" : "completeStep",
        stepId,
        confirmation,
      },
    };
  return null;
}
function Correction({
  stepId,
  eventId,
  omission,
  disabled,
  act,
}: {
  stepId: string;
  eventId: string;
  omission: boolean;
  disabled: boolean;
  act: Props["act"];
}) {
  return (
    <div className="correction">
      <p>現物を見て、投入状態を選んでください。</p>
      {(
        [
          "added",
          "notAdded",
          "unknown",
          ...(omission ? ["omitted"] : []),
        ] as const
      ).map((value) => (
        <button
          key={value}
          disabled={disabled}
          onClick={() =>
            act({
              action: "correct",
              stepId,
              eventId,
              observed: value as "added" | "notAdded" | "unknown" | "omitted",
            })
          }
        >
          {
            {
              added: "投入済みを確認",
              notAdded: "未投入を確認",
              unknown: "不明・保留",
              omitted: "この調味料を省いて続行",
            }[value]
          }
        </button>
      ))}
    </div>
  );
}
export function CookingView({
  session: s,
  now,
  checkAddition,
  observe,
  disabled,
  act,
  onClose,
}: Props) {
  const [editing, setEditing] = useState<string | null>(null),
    [correctId, setCorrectId] = useState<string | null>(null);
  const guidance = selectNext(s.meal, s, now),
    step = s.meal.steps.find((v) => v.id === guidance.stepId);
  const dish =
    s.meal.dishes.find((d) => d.dishId === step?.dishId) ?? s.meal.dishes[0];
  const source = dish.weightAdjustment?.sourceIngredientId;
  const weight = s.weights[dish.dishId],
    needsWeight = !!(source && step?.take?.includes(source) && !weight);
  const showEditor =
    canWeigh(s, dish) && (needsWeight || editing === dish.dishId);
  const multi = s.meal.dishes.length > 1;
  const nameOf = (id?: string) =>
    s.meal.dishes.find((d) => d.dishId === id)?.name;
  const nextLocal =
    step && dish.steps[dish.steps.findIndex((x) => x.id === step.id) + 1];
  const operation =
    step && mainOperation(step, guidance.current, guidance.overlap);
  const heating = step?.action === "heat" && guidance.current === "continue";
  const heatTimerRunning =
    heating &&
    s.steps[step.id].deadline !== undefined &&
    !guidance.due.includes(step.id);
  const actionButton = operation && (
    <button
      className="primary"
      disabled={disabled}
      onClick={() => act(operation.operation)}
    >
      {operation.label}
    </button>
  );
  const correcting = (op: Operation) => {
    act(op);
    setCorrectId(null);
  };
  return (
    <>
      <header className="session-title">
        <p className="eyebrow">
          {s.meal.date}　·　{s.meal.servings}人分
        </p>
        <h1>{s.status === "finished" ? "調理が完了しました" : dish.name}</h1>
        {guidance.progress.map((p) => (
          <div className="course-progress" key={p.dishId}>
            {(multi || s.status === "finished") && (
              <span>{nameOf(p.dishId)}</span>
            )}
            <progress
              aria-label={multi ? nameOf(p.dishId) + "の進捗" : "料理の進捗"}
              value={p.done}
              max={p.total}
            />
            <span>
              {p.done} / {p.total} 工程
            </span>
          </div>
        ))}
      </header>
      {s.meal.steps
        .filter((v) => s.steps[v.id].deadline !== undefined)
        .sort((a, b) => s.steps[a.id].deadline! - s.steps[b.id].deadline!)
        .map((v) => {
          const deadline = s.steps[v.id].deadline!,
            due = now >= deadline,
            elapsed = now - deadline;
          return (
            <aside
              key={v.id}
              className={due ? "warning" : "running-clock"}
              role={due ? "alert" : undefined}
            >
              <strong>
                {due ? "タイマーの確認が必要です" : "タイマー作動中"}
              </strong>
              <p>
                {multi && nameOf(v.dishId) + "　"}
                {v.mode === "wait" ? "仕上がり確認" : v.instruction}　
                {due
                  ? "期限から " + countdown(elapsed) + " 経過"
                  : "残り " + countdown(deadline - now)}
              </p>
              {due && guidance.activeId && guidance.activeId !== v.id && (
                <p>
                  {nameOf(
                    s.meal.steps.find((x) => x.id === guidance.activeId)
                      ?.dishId,
                  )}
                  の作業を安全に止めて確認してください。
                </p>
              )}
              {due && <p>{v.completion ?? "現物の状態を確認してください"}</p>}
              {s.status === "cooking" &&
                guidance.current === "continue" &&
                guidance.activeId !== v.id &&
                guidance.due.find((id) => s.steps[id].state === "waiting") ===
                  v.id && (
                  <details>
                    <summary>作業を安全に中断して確認する</summary>
                    <p>
                      監視中の作業から安全に手を離せることと、{nameOf(v.dishId)}
                      の仕上がりを確認してください。
                    </p>
                    <button
                      disabled={disabled}
                      onClick={() =>
                        act({
                          action: "confirmWait",
                          stepId: v.id,
                          confirmation: v.completion ?? "仕上がりを確認",
                          safeInterruption: true,
                        })
                      }
                    >
                      安全に中断し、仕上がりを確認した
                    </button>
                  </details>
                )}
              {v.checkWithinSeconds !== undefined &&
                elapsed > v.checkWithinSeconds * 1000 && (
                  <p>確認猶予を過ぎました</p>
                )}
            </aside>
          );
        })}
      {s.status === "finished" ? (
        <FinishFeedback session={s} onClose={onClose} />
      ) : s.status === "paused" ? (
        <section className="task-card">
          <h2>調理画面を中断中</h2>
          <p>加熱やタイマーは続いています。現物を確認して再開してください。</p>
          <button
            className="primary"
            disabled={disabled}
            onClick={() => act({ action: "resume" })}
          >
            現物を確認して再開
          </button>
        </section>
      ) : s.hold &&
        step &&
        guidance.current === "blocked" &&
        step.id === s.hold.stepId ? (
        <section className="task-card">
          <p className="eyebrow">{dish.name}　·　投入を保留中</p>
          <h2>{step.ingredients.map((i) => i.name).join("・")}の状態を確認</h2>
          <Correction
            {...s.hold}
            disabled={disabled}
            act={correcting}
            omission={dish.steps
              .slice(dish.steps.findIndex((x) => x.id === step.id) + 1)
              .some((x) => s.steps[x.id].state !== "pending")}
          />
        </section>
      ) : guidance.current === "blocked" ? (
        <section className="task-card" aria-label="待機中">
          <p className="eyebrow">{step && dish.name + "　·　"}待機中</p>
          <h2>{guidance.reason}</h2>
          {step && s.steps[step.id].deadline !== undefined && (
            <p>
              確認予定　{time(s.steps[step.id].deadline!)}（あと{" "}
              {countdown(s.steps[step.id].deadline! - now)}）<br />
              {step.completion}
            </p>
          )}
        </section>
      ) : step && step.id === checkAddition ? (
        <section className="task-card" aria-label="投入状態の確認">
          <p className="eyebrow">{dish.name}　·　投入記録の確認</p>
          <h2>
            {step.ingredients.map((i) => i.name).join("・")}は投入済みですか？
          </h2>
          <p>
            この分量の投入は記録されていません。現物と履歴を確認してください。
          </p>
          <dl className="card-portions">
            {effectivePortions(s, step).map((i) => (
              <div key={i.id}>
                <dt>{i.name}</dt>
                <dd>
                  {amount(i.amount)} {unitNames[i.unit] ?? i.unit}
                </dd>
              </div>
            ))}
          </dl>
          <p>食塩相当量は未確認です。</p>
          <button disabled={disabled} onClick={() => observe(step.id, "added")}>
            投入済みを確認
          </button>
          <button
            disabled={disabled}
            onClick={() => observe(step.id, "notAdded")}
          >
            未投入を確認
          </button>
          <button
            disabled={disabled}
            onClick={() => observe(step.id, "unknown")}
          >
            不明・保留
          </button>
        </section>
      ) : step ? (
        <section className="task-card" aria-label="現在の操作">
          <p className="eyebrow">
            {dish.name}　·　工程{" "}
            {dish.steps.findIndex((x) => x.id === step.id) + 1}
          </p>
          <h2>
            {guidance.current === "confirm"
              ? "仕上がりを確認する"
              : heating
                ? "加熱中"
                : step.instruction}
          </h2>
          {heating && <p>{step.instruction}</p>}
          {step.ingredients.length > 0 && (
            <dl className="card-portions">
              {effectivePortions(s, step).map((i) => (
                <div key={i.id}>
                  <dt>
                    {i.name}
                    {needsWeight && i.id === source && "（予定量）"}
                  </dt>
                  <dd>
                    {amount(i.amount)} {unitNames[i.unit] ?? i.unit}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {step.appliance && (
            <p className="appliance-setting">
              {equipmentNames[step.appliance.resource] ??
                step.appliance.resource}
              　{step.appliance.setting}
            </p>
          )}
          {step.action === "measure" && <p>食塩相当量は未確認です。</p>}
          {step.safetyNote && <p>{step.safetyNote}</p>}
          {step.completion && (
            <p className="completion">
              <strong>確認すること</strong>　{step.completion}
            </p>
          )}
          {showEditor ? (
            <WeightForm
              session={s}
              dish={dish}
              disabled={disabled}
              act={act}
              prep={
                source &&
                step.take?.includes(source) &&
                step.action === "prepare" &&
                (operation?.operation.action === "perform" ||
                  operation?.operation.action === "completeStep")
                  ? operation.operation
                  : undefined
              }
              close={() => setEditing(null)}
            />
          ) : (
            <>
              {heatTimerRunning ? (
                <details>
                  <summary>タイマーより早く加熱を終えた場合</summary>
                  {actionButton}
                </details>
              ) : (
                actionButton
              )}
              {guidance.reason && <p>{guidance.reason}</p>}
              {s.status === "cooking" && weight && canWeigh(s, dish) && (
                <button
                  disabled={disabled}
                  onClick={() => setEditing(dish.dishId)}
                >
                  食材の重さを修正
                </button>
              )}
              {step.action === "measure" && (
                <button
                  disabled={disabled}
                  onClick={() => act({ action: "hold", stepId: step.id })}
                >
                  投入したか不明
                </button>
              )}
            </>
          )}
        </section>
      ) : (
        <p role="status">{guidance.reason}</p>
      )}
      {multi &&
        nextLocal &&
        guidance.current !== "blocked" &&
        s.status === "cooking" && (
          <p className="up-next">この料理の次の工程　{nextLocal.instruction}</p>
        )}
      {s.status === "cooking" && (
        <button
          className="pause"
          disabled={disabled}
          onClick={() => act({ action: "pause" })}
        >
          中断する
        </button>
      )}
      <details className="history">
        <summary>調理履歴</summary>
        <ol>
          {s.events.map((e) => {
            const id = "stepId" in e.operation ? e.operation.stepId : undefined,
              item = s.meal.steps.find((v) => v.id === id);
            const canCorrect =
              s.status === "cooking" &&
              !checkAddition &&
              !s.hold &&
              item?.action === "measure" &&
              id &&
              latestIngredientRecord(s, id)?.id === e.id &&
              s.steps[id].state === "done" &&
              e.operation.action !== "hold";
            return (
              <li key={e.id}>
                <time>{time(e.at)}</time>
                <div>
                  <p>
                    {multi &&
                      (item || "dishId" in e.operation) &&
                      nameOf(
                        item?.dishId ??
                          ("dishId" in e.operation
                            ? e.operation.dishId
                            : undefined),
                      ) + "　"}
                    {item?.instruction}
                  </p>
                  <strong>{e.description}</strong>
                  {e.portions?.map((i) => (
                    <span key={i.id} className="history-portion">
                      {i.name} {amount(i.amount)} {unitNames[i.unit] ?? i.unit}
                    </span>
                  ))}
                  {canCorrect &&
                    id &&
                    (correctId === e.id ? (
                      <Correction
                        eventId={e.id}
                        stepId={id}
                        disabled={disabled}
                        act={correcting}
                        omission={false}
                      />
                    ) : (
                      <button
                        disabled={disabled}
                        onClick={() => setCorrectId(e.id)}
                      >
                        投入記録を訂正
                      </button>
                    ))}
                </div>
              </li>
            );
          })}
        </ol>
      </details>
    </>
  );
}
