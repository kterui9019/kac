# PASS — 要件から実装単位までの対応確認

3つの対応表で、上流IDと実在する出力先を照合した。全40行がOKで、欠落・孤立・参照先不明は0件。これは実装前の対応確認であり、動作の合否は各回のテストで記録する。

| 対応表 | 上流ID | 対応先 |
|---|---|---|
| user-stories | FR1.1 | US1.1, US2.1 |
| user-stories | FR1.2 | US1.1 |
| user-stories | FR1.3 | US1.1 |
| user-stories | FR2.1 | US1.1, US3.2 |
| user-stories | FR2.2 | US2.2, US3.1 |
| user-stories | FR2.3 | US1.1, US3.1 |
| user-stories | FR3.1 | US2.1, US3.1 |
| user-stories | FR3.2 | US2.2 |
| user-stories | FR4.1 | US3.3 |
| user-stories | FR4.2 | US3.3 |
| user-stories | FR4.3 | US3.3 |
| user-stories | FR5.1 | US3.2, US3.3, US3.4 |
| user-stories | FR5.2 | US3.4 |
| user-stories | FR5.3 | US3.2, US3.4 |
| user-stories | FR6.1 | US3.1, US3.2, US3.3, US3.4 |
| user-stories | FR6.2 | US3.5 |
| user-stories | FR7.1 | US4.1 |
| user-stories | FR7.2 | US4.1 |
| user-stories | NFR1 | US3.4 |
| user-stories | NFR2 | US3.4 |
| user-stories | NFR3 | US4.1 |
| user-stories | NFR4 | US4.1 |
| domain-design | US1.1 | RecipeCompiler |
| domain-design | US2.1 | KitchenApp |
| domain-design | US2.2 | Shopping |
| domain-design | US3.1 | KitchenApp, RecipeCompiler, CookingRuntime |
| domain-design | US3.2 | CookingRuntime |
| domain-design | US3.3 | MealScheduler, CookingRuntime |
| domain-design | US3.4 | CookingRuntime, KitchenApp |
| domain-design | US3.5 | Feedback, KitchenApp |
| domain-design | US4.1 | CatalogCli |
| units-generation | US1.1 | U1 |
| units-generation | US2.1 | U2 |
| units-generation | US2.2 | U4 |
| units-generation | US3.1 | U1 |
| units-generation | US3.2 | U2 |
| units-generation | US3.3 | U3 |
| units-generation | US3.4 | U2 |
| units-generation | US3.5 | U5 |
| units-generation | US4.1 | U1 |
