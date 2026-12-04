# 要件と実装の対応

`aidlc engine sensor-traceability --stage build-and-test` の判定は合格。未対応は0件。要件から受け入れ条件へ、各条件から担当単位と実装ファイルへたどれる。

| 要件・条件 | 対応する条件または担当単位と実装ファイル |
|---|---|
| FR1.1 | AC1.1.1、AC1.1.2、AC1.1.3、AC1.1.4、AC2.1.1、AC2.1.2 |
| FR1.2 | AC1.1.1、AC1.1.2、AC1.1.3、AC1.1.4 |
| FR1.3 | AC1.1.1、AC1.1.2、AC1.1.3、AC1.1.4 |
| FR2.1 | AC1.1.1、AC1.1.2、AC1.1.3、AC1.1.4、AC3.2.1、AC3.2.2 |
| FR2.2 | AC2.2.1、AC2.2.2、AC2.2.3、AC3.1.1、AC3.1.2 |
| FR2.3 | AC1.1.1、AC1.1.2、AC1.1.3、AC1.1.4、AC3.1.1、AC3.1.2 |
| FR3.1 | AC2.1.1、AC2.1.2、AC3.1.1、AC3.1.2 |
| FR3.2 | AC2.2.1、AC2.2.2、AC2.2.3 |
| FR4.1 | AC3.3.1、AC3.3.2、AC3.3.3、AC3.3.4 |
| FR4.2 | AC3.3.1、AC3.3.2、AC3.3.3、AC3.3.4 |
| FR4.3 | AC3.3.1、AC3.3.2、AC3.3.3、AC3.3.4 |
| FR5.1 | AC3.2.1、AC3.2.2、AC3.3.1、AC3.3.2、AC3.3.3、AC3.3.4、AC3.4.1、AC3.4.2、AC3.4.3 |
| FR5.2 | AC3.4.1、AC3.4.2、AC3.4.3 |
| FR5.3 | AC3.2.1、AC3.2.2、AC3.4.1、AC3.4.2、AC3.4.3 |
| FR6.1 | AC3.1.1、AC3.1.2、AC3.2.1、AC3.2.2、AC3.3.1、AC3.3.2、AC3.3.3、AC3.3.4、AC3.4.1、AC3.4.2、AC3.4.3 |
| FR6.2 | AC3.5.1、AC3.5.2 |
| FR7.1 | AC4.1.1、AC4.1.2、AC4.1.3、AC4.1.4 |
| FR7.2 | AC4.1.1、AC4.1.2、AC4.1.3、AC4.1.4 |
| NFR1 | u1-recipe-preview: NFR1.1、u2-single-dish: NFR1.1、u3-multi-dish: NFR1.1、u4-weekly-shopping: NFR1.1、u5-feedback-offline: NFR1.1 |
| NFR2 | u1-recipe-preview: NFR2.1、u2-single-dish: NFR2.1、u2-single-dish: NFR2.2、u3-multi-dish: NFR2.1、u4-weekly-shopping: NFR2.1、u5-feedback-offline: NFR2.1、u5-feedback-offline: NFR2.2 |
| NFR3 | u1-recipe-preview: NFR3.1、u2-single-dish: NFR3.1、u3-multi-dish: NFR3.1、u3-multi-dish: NFR3.2、u4-weekly-shopping: NFR3.1、u4-weekly-shopping: NFR3.2、u5-feedback-offline: NFR3.1、u5-feedback-offline: NFR3.2 |
| NFR4 | u1-recipe-preview: NFR4.1、u1-recipe-preview: NFR4.2、u2-single-dish: NFR4.1、u2-single-dish: NFR4.2、u3-multi-dish: NFR4.1、u4-weekly-shopping: NFR4.1、u4-weekly-shopping: NFR4.2、u4-weekly-shopping: NFR4.3、u5-feedback-offline: NFR4.1、u5-feedback-offline: NFR4.2 |
| AC1.1.1 | u1-recipe-preview: src/compiler/index.ts |
| AC1.1.2 | u1-recipe-preview: tests/u1/compiler.test.ts |
| AC1.1.3 | u1-recipe-preview: tests/u1/schema.test.ts |
| AC1.1.4 | u1-recipe-preview: data/flavors/salt-lemon.yaml、u4-weekly-shopping: data/recipes/tomato-tofu.yaml |
| AC2.1.1 | u4-weekly-shopping: data/meal-plans/2026-W50.yaml |
| AC2.1.2 | u2-single-dish: src/runtime/storage.ts、u4-weekly-shopping: src/app/weekly-plan.tsx |
| AC2.2.1 | u4-weekly-shopping: tests/e2e/u4-weekly-shopping.spec.ts |
| AC2.2.2 | u4-weekly-shopping: src/shopping/index.ts |
| AC2.2.3 | u4-weekly-shopping: tests/u4/format.test.ts |
| AC3.1.1 | u2-single-dish: src/app/preview.tsx、u3-multi-dish: tests/u3/meal.test.ts、u4-weekly-shopping: src/app/preview.tsx |
| AC3.1.2 | u2-single-dish: src/app/cooking-view.tsx、u3-multi-dish: src/app/cooking-view.tsx |
| AC3.2.1 | u2-single-dish: tests/e2e/u2-cooking.spec.ts |
| AC3.2.2 | u2-single-dish: tests/u2/runtime.test.ts |
| AC3.3.1 | u3-multi-dish: src/scheduler/resources.ts |
| AC3.3.2 | u3-multi-dish: tests/u3/scheduler.test.ts |
| AC3.3.3 | u3-multi-dish: src/runtime/index.ts |
| AC3.3.4 | u3-multi-dish: src/scheduler/index.ts |
| AC3.4.1 | u5-feedback-offline: tests/e2e/u5-finish-offline.spec.ts |
| AC3.4.2 | u2-single-dish: tests/e2e/u2-storage.spec.ts、u3-multi-dish: src/runtime/index.ts |
| AC3.4.3 | u2-single-dish: tests/e2e/u2-cooking.spec.ts、u3-multi-dish: tests/e2e/u3-multi-dish.spec.ts、u5-feedback-offline: tests/e2e/u5-finish-offline.spec.ts |
| AC3.5.1 | u5-feedback-offline: src/app/finish-feedback.tsx |
| AC3.5.2 | u5-feedback-offline: src/runtime/feedback.ts |
| AC4.1.1 | u4-weekly-shopping: .github/workflows/kitchenops.yml |
| AC4.1.2 | u5-feedback-offline: README.md |
| AC4.1.3 | u5-feedback-offline: tests/e2e/u5-finish-offline.spec.ts |
| AC4.1.4 | u5-feedback-offline: scripts/verify-export.ts |
