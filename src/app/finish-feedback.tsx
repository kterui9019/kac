"use client";
import { useState } from "react";
import type { Session } from "../runtime/types";
import {
  savedFeedback,
  exportFeedback,
  tastes,
  difficulties,
  problems,
  type Feedback,
  type FeedbackInput,
} from "../runtime/feedback";
import { recordFeedback, loadSession } from "../runtime/storage";
import { download } from "./download";

function Rating({
  label,
  choices,
  value,
  change,
}: {
  label: string;
  choices: readonly string[];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">未選択</option>
        {choices.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Saved({
  feedback,
  session,
}: {
  feedback: Feedback;
  session: Session;
}) {
  const step = session.meal.steps.find((s) => s.id === feedback.stepId);
  function save(format: "json" | "markdown") {
    const json = format === "json";
    download(
      exportFeedback(feedback, format),
      "kitchenops-feedback-" + feedback.recipeId + (json ? ".json" : ".md"),
      json ? "application/json" : "text/markdown;charset=utf-8",
    );
  }
  return (
    <section className="feedback-saved" aria-label="保存済みの振り返り">
      <p role="status">この料理の振り返りを保存しました</p>
      <dl>
        {[
          ["味", feedback.taste],
          ["作りやすさ", feedback.ease],
          ["気になったこと", feedback.categories.join("、")],
          ["工程", step?.instruction],
          ["メモ", feedback.note],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <div className="export-actions">
        <button onClick={() => save("json")}>JSONを保存</button>
        <button onClick={() => save("markdown")}>Markdownを保存</button>
      </div>
    </section>
  );
}
export function FinishFeedback({
  session,
  onClose,
}: {
  session: Session;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<FeedbackInput>(() => ({
    dishId:
      savedFeedback(session).at(-1)?.dishId ?? session.meal.dishes[0].dishId,
    categories: [],
  }));
  const [open, setOpen] = useState(() => savedFeedback(session).length > 0);
  const [snapshot, setSnapshot] = useState(session);
  const [expected, setExpected] = useState(session.version);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = snapshot.version >= session.version ? snapshot : session;
  const dish = latest.meal.dishes.find((d) => d.dishId === draft.dishId)!;
  const stored = savedFeedback(latest).find((f) => f.dishId === draft.dishId);
  function choose(id: string) {
    setDraft({ dishId: id, categories: [] });
    setError("");
    setExpected(latest.version);
  }
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    const response = await recordFeedback(session.sessionId, expected, draft);
    if (!response.ok)
      setError(
        response.error.code === "alreadyCooking"
          ? "記録を確認してください"
          : response.error.message,
      );
    const fresh = await loadSession(session.sessionId);
    if (fresh.ok) {
      setSnapshot(fresh.value);
      setExpected(fresh.value.version);
    } else if (response.ok)
      setError("保存済みの記録を読み込めません。画面を開き直してください");
    setBusy(false);
  }
  return (
    <section className="task-card finish">
      <button
        className="primary"
        data-testid="finish-return"
        onClick={onClose}
        disabled={busy}
      >
        週間献立へ戻る
      </button>
      {!open ? (
        <button
          onClick={() => {
            setOpen(true);
            setExpected(latest.version);
          }}
        >
          振り返りを記録
        </button>
      ) : (
        <div className="feedback-form">
          <h2>振り返り</h2>
          <label>
            対象の料理
            <select
              disabled={busy}
              value={dish.dishId}
              onChange={(e) => choose(e.target.value)}
            >
              {session.meal.dishes.map((d) => (
                <option key={d.dishId} value={d.dishId}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          {error && <p role="alert">{error}</p>}
          {stored ? (
            <Saved feedback={stored} session={session} />
          ) : (
            <fieldset disabled={busy}>
              <legend>この料理の評価（任意）</legend>
              <div className="feedback-ratings">
                <Rating
                  label="味"
                  choices={tastes}
                  value={draft.taste ?? ""}
                  change={(v) => setDraft({ ...draft, taste: v || undefined })}
                />
                <Rating
                  label="作りやすさ"
                  choices={difficulties}
                  value={draft.ease ?? ""}
                  change={(v) => setDraft({ ...draft, ease: v || undefined })}
                />
              </div>
              <fieldset className="problem-options">
                <legend>気になったこと</legend>
                {problems.map((p) => (
                  <label key={p}>
                    <input
                      type="checkbox"
                      checked={draft.categories.includes(p)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          categories: e.target.checked
                            ? [...draft.categories, p]
                            : draft.categories.filter((v) => v !== p),
                        })
                      }
                    />
                    {p}
                  </label>
                ))}
              </fieldset>
              <label>
                対象の工程
                <select
                  value={draft.stepId ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, stepId: e.target.value || undefined })
                  }
                >
                  <option value="">料理全体</option>
                  {dish.steps.map((s, i) => (
                    <option key={s.id} value={s.id}>
                      {i + 1}. {s.instruction}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                メモ
                <textarea
                  rows={3}
                  value={draft.note ?? ""}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                />
              </label>
              <button className="primary" onClick={() => void submit()}>
                {busy ? "保存中…" : "振り返りを保存"}
              </button>
            </fieldset>
          )}
        </div>
      )}
    </section>
  );
}
