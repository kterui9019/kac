import { WeeklyPlan } from "./weekly-plan";
import catalogData from "../../generated/catalog.json";
import type { Catalog } from "../domain/types";
export default function Page() {
  return <WeeklyPlan catalog={catalogData as unknown as Catalog} />;
}
