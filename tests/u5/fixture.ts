import { waiting, run } from "../u2/fixture";
export function finishedSession() {
  const { s, ids } = waiting();
  const at = s.steps[ids[5]].deadline!;
  const checked = run(
    s,
    { action: "confirmWait", stepId: ids[5], confirmation: "確認" },
    at,
  );
  return run(
    checked,
    { action: "perform", stepId: ids[6], confirmation: "盛った" },
    at + 1,
  );
}
