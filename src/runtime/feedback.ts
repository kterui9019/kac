import type { Outcome, Session, SessionEvent } from "./types";

export const tastes = ["ちょうどよい", "薄い", "濃い"] as const;
export const difficulties = ["作りやすい", "ふつう", "難しい"] as const;
export const problems = [
  "投入忘れ",
  "分量間違い",
  "順序・指示",
  "焦げ・時間管理",
  "その他",
] as const;

export type FeedbackInput = {
  dishId: string;
  stepId?: string;
  taste?: string;
  ease?: string;
  categories: string[];
  note?: string;
};
export type Feedback = FeedbackInput & {
  schemaVersion: 1;
  catalogRevision: string;
  sessionId: string;
  recipeId: string;
};

export function savedFeedback(session: Session): Feedback[] {
  return session.events.flatMap(({ operation }) =>
    operation.action === "recordFeedback" ? [operation.feedback] : [],
  );
}
export function makeFeedback(
  session: Session,
  input: FeedbackInput,
): Outcome<Feedback> {
  const dish = session.meal.dishes.find((d) => d.dishId === input.dishId);
  if (
    session.status !== "finished" ||
    !dish ||
    (input.stepId !== undefined &&
      !dish.steps.some((s) => s.id === input.stepId)) ||
    (input.taste !== undefined && !tastes.some((v) => v === input.taste)) ||
    (input.ease !== undefined && !difficulties.some((v) => v === input.ease)) ||
    !Array.isArray(input.categories) ||
    !input.categories.every((v) => problems.some((p) => p === v)) ||
    (input.note !== undefined && typeof input.note !== "string")
  ) {
    return {
      ok: false,
      error: {
        code: "invalid",
        message: "完了した料理と振り返りの入力を確認してください",
      },
    };
  }
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      catalogRevision: session.meal.catalogRevision,
      sessionId: session.sessionId,
      recipeId: dish.recipeId,
      dishId: dish.dishId,
      ...(input.stepId && { stepId: input.stepId }),
      ...(input.taste && { taste: input.taste }),
      ...(input.ease && { ease: input.ease }),
      categories: [...new Set(input.categories)],
      ...(input.note && { note: input.note }),
    },
  };
}

export function appendFeedback(
  session: Session,
  expectedVersion: number,
  input: FeedbackInput,
  at: number,
): Outcome<Session> {
  if (
    session.version !== expectedVersion ||
    savedFeedback(session).some((f) => f.dishId === input.dishId)
  ) {
    return {
      ok: false,
      error: {
        code: "stale",
        message:
          "別の操作で記録が確定しました。保存済みの内容を読み直してください",
      },
    };
  }
  if (!Number.isSafeInteger(at))
    return {
      ok: false,
      error: { code: "invalid", message: "保存時刻を確認してください" },
    };
  const result = makeFeedback(session, input);
  if (!result.ok) return result;
  const version = session.version + 1;
  const event: SessionEvent = {
    id: String(version),
    at,
    operation: { action: "recordFeedback", feedback: result.value },
    description: "振り返りを保存",
  };
  return {
    ok: true,
    value: { ...session, version, events: [...session.events, event] },
  };
}

export function exportFeedback(
  feedback: Feedback,
  format: "json" | "markdown",
): string {
  if (format === "json") return JSON.stringify(feedback, null, 2) + "\n";
  const values = [
    ["schemaVersion", String(feedback.schemaVersion)],
    ["catalogRevision", feedback.catalogRevision],
    ["sessionId", feedback.sessionId],
    ["recipeId", feedback.recipeId],
    ["dishId", feedback.dishId],
    ["stepId", feedback.stepId],
    ["味", feedback.taste],
    ["作りやすさ", feedback.ease],
    ["問題", feedback.categories.join("、")],
    ["メモ", feedback.note],
  ];
  // Indented blocks keep multi-line notes and Markdown punctuation literal.
  return (
    "# 調理の振り返り\n\n" +
    values
      .filter(([, v]) => v !== undefined && v !== "")
      .map(
        ([label, v]) =>
          "## " +
          label +
          "\n\n" +
          v!
            .split(/\r\n|\r|\n/)
            .map((line) => "    " + line)
            .join("\n"),
      )
      .join("\n\n") +
    "\n"
  );
}
