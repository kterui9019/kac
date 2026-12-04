import type { ShoppingList } from "./index";
import { unitNames } from "../domain/units";
export const shoppingJson = (list: ShoppingList) =>
  JSON.stringify(list, null, 2) + "\n";
const escapeText = (s: string) =>
  s.replace(/[\r\n]+/g, " ").replace(/[\\|`*_\[\]<>]/g, "\\$&");
export function shoppingMarkdown(list: ShoppingList) {
  const lines = [
    "# 買い物リスト",
    "",
    list.from + " 〜 " + list.through,
    "",
    "献立リビジョン " + escapeText(list.catalogRevision),
    "",
    "## 対象の食事",
    "",
  ];
  for (const m of list.meals)
    lines.push("- " + escapeText(m.mealId) + "　" + m.servings + "人分");
  if (!list.meals.length) lines.push("対象の食事はありません。");
  lines.push("", "## 材料の目安", "", "| 材料 | 必要量 |", "|---|---:|");
  for (const i of list.items)
    lines.push(
      "| " +
        escapeText(i.name) +
        " | " +
        i.amount +
        " " +
        (unitNames[i.unit] ?? i.unit) +
        " |",
    );
  return lines.join("\n") + "\n";
}
