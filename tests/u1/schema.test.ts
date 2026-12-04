import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { readDefinition } from "../../src/domain/schema";
const path = "data/recipes/lemon-cucumber.yaml";
const original = readFileSync(path, "utf8");
describe("レシピの入力境界", () => {
  it("器具欄から家電を使う工程にも一致する設定と仕上がり条件を要求する", () => {
    const source = original
      .replace(
        "action: prepare",
        "action: heat\n      completion: 仕上がりを確認",
      )
      .replace("board: 1", "bistro: 1");
    expect(() => readDefinition("recipes", source, path)).toThrow("bistro");
    const configured = source.replace(
      "action: heat",
      "action: heat\n      appliance: { resource: bistro, setting: 指定モード }",
    );
    expect(
      readDefinition("recipes", configured, path).bindings.prep[0].appliance
        ?.resource,
    ).toBe("bistro");
    expect(() =>
      readDefinition(
        "recipes",
        configured.replace("resource: bistro", "resource: hotcook"),
        path,
      ),
    ).toThrow("bistro");
    expect(() =>
      readDefinition(
        "recipes",
        configured.replace("      completion: 仕上がりを確認\n", ""),
        path,
      ),
    ).toThrow("確認条件");
  });
  it("実際のサンプルを料理として読む", () =>
    expect(readDefinition("recipes", original, path).baseServings).toBe(2));
  it.each([
    ["baseServings: 2", "baseServings: 0"],
    ["unit: g", "unit: 曖昧"],
    ["amount: 244", "amount: -1"],
    ["maxServings: 4", "maxServings: 1"],
    ["id: slice", "id: slice\n      id: duplicate"],
    ["action: prepare", "action: prepare\n      checkWithinSeconds: 5"],
    ["action: prepare", "action: heat"],
    ["action: prepare", "action: rest\n      mode: wait"],
    ["estimatedSeconds: 90", "estimatedSeconds: 0"],
    [
      "action: prepare",
      "action: prepare\n      appliance: { resource: bistro, setting: '' }",
    ],
  ])("不正入力を場所付きで拒否する %s → %s", (from, to) =>
    expect(() =>
      readDefinition("recipes", original.replace(from, to), path),
    ).toThrow(path),
  );
  it("根拠のある冷蔵待ちを受理する", () =>
    expect(
      readDefinition(
        "recipes",
        original.replace(
          "action: prepare",
          "action: rest\n      mode: wait\n      overlapSafe: true\n      timerSeconds: 300\n      safetyNote: 加熱しない冷蔵工程\n      completion: 取り出して確認する",
        ),
        path,
      ).bindings.prep[0].timerSeconds,
    ).toBe(300));
});
