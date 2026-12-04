"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { mealIdOf } from "../compiler";
import type { Catalog } from "../domain/types";
import type { Session } from "../runtime/types";
import { loadCurrentSession, watchSessions } from "../runtime/storage";
import { addDays, initialWeek, localDate, weeklyMeals } from "../shopping/week";
import type { DateRange } from "../shopping";
import { Preview } from "./preview";
import { ShoppingView } from "./shopping-view";
import { ServingsControl } from "./servings-control";
import { CookingShell } from "./cooking-shell";

function onDateChange(cb: () => void) {
  const timer = window.setInterval(cb, 60000);
  window.addEventListener("focus", cb);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", cb);
  };
}
function shortDate(day: string) {
  const [, month, date] = day.split("-");
  return Number(month) + "月" + Number(date) + "日";
}
const names = ["月", "火", "水", "木", "金", "土", "日"];
const roles = { main: "主菜", side: "副菜", soup: "汁物" };
type View = "week" | "shopping" | "preview" | "resume";
export function WeeklyPlan({ catalog }: { catalog: Catalog }) {
  const meals = weeklyMeals(catalog);
  const today = useSyncExternalStore(
    onDateChange,
    () => localDate(new Date()),
    () => "",
  );
  const initial = initialWeek(meals, today || meals[0]?.date || "2000-01-03");
  const [chosenWeek, chooseWeek] = useState<string | null>(null);
  const week = chosenWeek ?? initial;
  const detail = useRef<HTMLElement>(null);
  function pickDay(date: string) {
    selectDay(date);
    if (window.matchMedia("(max-width:699px)").matches)
      detail.current?.focus({ preventScroll: false });
  }
  const [day, selectDay] = useState<string | null>(null);
  const [view, setView] = useState<View>("week");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [range, setRange] = useState<DateRange | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    let disposed = false,
      sequence = 0;
    async function reload() {
      const req = ++sequence;
      const result = await loadCurrentSession();
      if (disposed || req !== sequence) return;
      if (result.ok) {
        setSession(result.value);
        setStorageError("");
      } else
        setStorageError(
          result.error.code === "alreadyCooking"
            ? "調理記録を確認してください"
            : result.error.message,
        );
    }
    void reload();
    const stop = watchSessions(reload);
    window.addEventListener("focus", reload);
    return () => {
      disposed = true;
      stop();
      window.removeEventListener("focus", reload);
    };
  }, [view]);
  useEffect(() => {
    const sync = () => {
      if (
        location.hash === "#cooking" ||
        location.hash.startsWith("#finished/")
      )
        setView("resume");
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function show(next: View) {
    setView(next);
    if (next === "resume") history.replaceState(null, "", "#cooking");
    else if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const browse = () => show("week");
  const selected =
    day ?? (today >= week && today <= addDays(week, 6) ? today : week);
  const meal = meals.find((m) => m.date === selected);
  const id = meal ? mealIdOf(meal) : "";
  const activeId = session?.meal.mealId;
  // A restarted tab can recover the planned serving count from the saved meal.
  // Actual ingredient weights stay inside that cooking session.
  const plannedCounts =
    session && meals.some((m) => mealIdOf(m) === activeId)
      ? { ...counts, [session.meal.mealId]: session.meal.servings }
      : counts;
  const portions = meal ? (plannedCounts[id] ?? meal.servings) : 0;
  const rangeNow = range ?? { from: week, through: addDays(week, 6) };
  if (view === "resume") return <CookingShell resume browse={browse} />;
  if (view === "preview" && meal)
    return (
      <Preview
        catalog={catalog}
        mealId={id}
        servings={portions}
        browse={browse}
        onEnter={() => history.replaceState(null, "", "#cooking")}
      />
    );
  if (view === "shopping")
    return (
      <ShoppingView
        catalog={catalog}
        counts={plannedCounts}
        lockedMeal={activeId}
        changeCount={changeCount}
        range={rangeNow}
        change={setRange}
        back={browse}
      />
    );
  const recipes = new Map(
    catalog.definitions.recipes.map((r) => [r.id, r.name]),
  );
  const todayMeal = meals.find((m) => m.date === today);
  function jump(start: string) {
    chooseWeek(start);
    selectDay(null);
    setRange(null);
  }
  function changeCount(id: string, n: number) {
    if (id !== activeId && Number.isSafeInteger(n) && n >= 1)
      setCounts((prev) => ({ ...prev, [id]: n }));
  }
  return (
    <main className="planner">
      <div className="week-title">
        <h1>週間献立</h1>
        <button
          className="shopping-link"
          data-testid="open-shopping"
          onClick={() => show("shopping")}
        >
          買い物リスト
        </button>
      </div>
      {storageError && (
        <p role="alert" className="warning">
          {storageError}
        </p>
      )}
      {session && (
        <section className="resume-callout">
          <p>
            <strong>進行中の調理</strong>　{shortDate(session.meal.date)}
          </p>
          <p>{session.meal.dishes.map((d) => d.name).join("・")}</p>
          <button
            className="primary"
            data-testid="resume"
            onClick={() => show("resume")}
          >
            調理を再開
          </button>
        </section>
      )}
      {today && (
        <p className="today-line">
          {todayMeal ? (
            <button
              data-testid="show-today"
              onClick={() => {
                jump(initial);
                selectDay(today);
              }}
            >
              今日の夕食を見る
            </button>
          ) : (
            "今日の夕食は未登録です"
          )}
        </p>
      )}
      <section aria-label="週を選ぶ" className="week-toolbar">
        <button
          aria-label="前の週"
          data-testid="prev-week"
          onClick={() => jump(addDays(week, -7))}
        >
          ‹
        </button>
        <h2>
          {week.slice(0, 4)}年{" "}
          <span>
            {shortDate(week)}〜{shortDate(addDays(week, 6))}
          </span>
        </h2>
        <button
          aria-label="次の週"
          data-testid="next-week"
          onClick={() => jump(addDays(week, 7))}
        >
          ›
        </button>
      </section>
      {!meals.length && <p>まだ献立が登録されていません。</p>}
      <div className="week-layout">
        <div className="day-list" aria-label="7日分の夕食">
          {names.map((weekday, index) => {
            const date = addDays(week, index),
              entry = meals.find((m) => m.date === date);
            const main =
              entry?.dishes.find((d) => d.role === "main") ?? entry?.dishes[0];
            return (
              <button
                data-testid={"day-" + date}
                key={date}
                className="day-row"
                aria-pressed={selected === date}
                onClick={() => pickDay(date)}
              >
                <span className="day-date">
                  {Number(date.slice(-2))}
                  <small>{weekday}</small>
                </span>
                <span className="day-text">
                  {date === today && <small>今日</small>}
                  <strong>{main ? recipes.get(main.recipe) : "未登録"}</strong>
                  {entry && (
                    <small>
                      {entry.dishes
                        .filter((d) => d !== main)
                        .map((d) => recipes.get(d.recipe))
                        .join("・")}
                    </small>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <section
          ref={detail}
          tabIndex={-1}
          className="meal-selection"
          aria-label="選んだ夕食"
        >
          <p className="eyebrow">{shortDate(selected)}の夕食</p>
          {meal ? (
            <>
              <ul className="menu-dishes">
                {[...meal.dishes]
                  .sort(
                    (a, b) =>
                      ["main", "side", "soup"].indexOf(a.role) -
                      ["main", "side", "soup"].indexOf(b.role),
                  )
                  .map((d) => (
                    <li key={d.recipe}>
                      <span>{roles[d.role]}</span>
                      <strong>{recipes.get(d.recipe)}</strong>
                    </li>
                  ))}
              </ul>
              <ServingsControl
                label="人数"
                servings={portions}
                locked={activeId === id}
                change={(n) => changeCount(id, n)}
              />
              <button
                data-testid="preview"
                className="primary"
                onClick={() => show("preview")}
              >
                材料と手順を確認
              </button>
            </>
          ) : (
            <p>この日の夕食は未登録です。</p>
          )}
        </section>
      </div>
    </main>
  );
}
