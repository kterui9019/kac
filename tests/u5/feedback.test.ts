import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FinishFeedback } from "../../src/app/finish-feedback";
import { OfflineStatus } from "../../src/app/offline-status";
import { download } from "../../src/app/download";
import {
  makeFeedback,
  appendFeedback,
  exportFeedback,
  savedFeedback,
} from "../../src/runtime/feedback";
import { waiting } from "../u2/fixture";
import { finishedSession } from "./fixture";
const s = finishedSession(),
  input = { dishId: s.meal.dishes[0].dishId, categories: [] };
it("未終了の入力を拒否する", () =>
  expect(makeFeedback(waiting().s, input).ok).toBe(false));
it("対象料理と開始時の版を解決する", () =>
  expect(makeFeedback(s, input)).toMatchObject({
    value: {
      catalogRevision: "sample-rev",
      recipeId: s.meal.dishes[0].recipeId,
    },
  }));
it("選んだ料理に属さない工程は拒否する", () =>
  expect(makeFeedback(s, { ...input, stepId: "other" }).ok).toBe(false));
it("カテゴリや味を検証する", () => {
  for (const change of [
    { categories: ["未知"] },
    { taste: "?" },
    { ease: "?" },
    { dishId: "other" },
  ])
    expect(makeFeedback(s, { ...input, ...change }).ok).toBe(false);
});
it("JSONとMarkdownに任意の工程・改行を含める", () => {
  const note = "# タレ\n| 次回 |";
  const f = makeFeedback(s, {
    ...input,
    taste: "濃い",
    ease: "ふつう",
    stepId: s.meal.steps[0].id,
    categories: ["分量間違い"],
    note,
  });
  if (!f.ok) throw Error();
  expect(JSON.parse(exportFeedback(f.value, "json"))).toEqual(f.value);
  const md = exportFeedback(f.value, "markdown");
  for (const t of [
    "## schemaVersion\n\n    1",
    f.value.catalogRevision,
    f.value.recipeId,
    f.value.stepId!,
    "    # タレ\n    | 次回 |",
  ])
    expect(md).toContain(t);
});
it("未選択工程を出力から省き、重複入力を拒否する", () => {
  const next = appendFeedback(s, s.version, input, 1234);
  if (!next.ok) throw Error();
  const [f] = savedFeedback(next.value);
  expect(f).not.toHaveProperty("stepId");
  expect(exportFeedback(f, "markdown")).not.toContain("stepId");
  expect(appendFeedback(next.value, next.value.version, input, 1235).ok).toBe(
    false,
  );
  expect(savedFeedback(s)).toEqual([]);
});
it("保存済みなら料理・工程と評価を表示し、メモのHTMLをテキストとして扱う", () => {
  const dish = s.meal.dishes[0];
  const result = appendFeedback(
    s,
    s.version,
    {
      dishId: dish.dishId,
      stepId: dish.steps[0].id,
      categories: ["投入忘れ"],
      taste: "薄い",
      ease: "ふつう",
      note: "<em>個人用</em>",
    },
    1234,
  );
  if (!result.ok) throw Error();
  const html = renderToStaticMarkup(
    createElement(FinishFeedback, { session: result.value, onClose: () => {} }),
  );
  for (const value of [
    dish.name,
    dish.steps[0].instruction,
    "薄い",
    "ふつう",
    "投入忘れ",
    "&lt;em&gt;個人用&lt;/em&gt;",
    "JSONを保存",
    "Markdownを保存",
  ])
    expect(html).toContain(value);
  expect(html).not.toContain("<em>");
  expect(renderToStaticMarkup(createElement(OfflineStatus))).toContain(
    "準備中",
  );
});
it("ファイル保存は端末のBlobに書き出し、利用後にURLを解放する", async () => {
  const create = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:feedback"),
    revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const anchor = { download: "", href: "", click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("document", {
    createElement: () => anchor,
    body: { append: vi.fn() },
  });
  vi.useFakeTimers();
  try {
    download("家庭のメモ", "feedback.md", "text/markdown");
    const file = create.mock.calls[0][0];
    if (!(file instanceof Blob)) throw new Error("Blobを生成してください");
    expect(file.type).toBe("text/markdown");
    expect(await file.text()).toBe("家庭のメモ");
    expect(anchor.download).toBe("feedback.md");
    expect(anchor.click).toHaveBeenCalledOnce();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith("blob:feedback");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
