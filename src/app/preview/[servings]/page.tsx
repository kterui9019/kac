import { Preview } from "../../preview";
import data from "../../../../generated/catalog.json";
import type { Catalog } from "../../../domain/types";
export function generateStaticParams() {
  return (
    process.env.KITCHENOPS_TEST_FIXTURES === "1" ? ["2", "4", "5"] : ["2"]
  ).map((servings) => ({ servings }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ servings: string }>;
}) {
  const { servings } = await params;
  const catalog = structuredClone(data) as unknown as Catalog;
  if (process.env.KITCHENOPS_TEST_FIXTURES === "1") {
    const single = catalog.definitions["meal-plans"][0].meals[0];
    single.dishes = single.dishes.filter((d) => d.recipe === "lemon-cucumber");
  }
  if (process.env.KITCHENOPS_TEST_FIXTURES === "1" && servings === "5") {
    const recipe = catalog.definitions.recipes.find(
      (entry) => entry.id === "lemon-cucumber",
    );
    const slice = recipe?.bindings.prep?.find((step) => step.id === "slice");
    if (!slice)
      throw new Error("試験用の lemon-cucumber/prep/slice がありません");
    slice.instruction += " <em>試験用の文字列</em>";
  }
  return <Preview servings={Number(servings)} catalog={catalog} />;
}
