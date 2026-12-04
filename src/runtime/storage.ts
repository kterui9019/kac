import { capacityProblem } from "../scheduler/resources";
import { initialSession, transition } from "./index";
import {
  appendFeedback,
  savedFeedback,
  type Feedback,
  type FeedbackInput,
} from "./feedback";
import type { Command, Outcome, Session } from "./types";
import type { CompiledMeal } from "../domain/types";

const database = "kitchenops";
const storeName = "cooking";
const current = "current";
type Stored = Session | string | undefined;
function failed<T>(
  code: "storage" | "unreadable" | "invalid",
  message: string,
): Outcome<T> {
  return { ok: false, error: { code, message } };
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(database, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(storeName);
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(new Error("他のタブがデータベースを使用中です"));
    req.onsuccess = () => resolve(req.result);
  });
}
function read(store: IDBObjectStore, key: string): Promise<Stored> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => Promise<Outcome<T>>,
): Promise<Outcome<T>> {
  let db: IDBDatabase | undefined, tx: IDBTransaction | undefined;
  try {
    db = await open();
    tx = db.transaction(storeName, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx!.oncomplete = () => resolve();
      tx!.onabort = () =>
        reject(tx!.error ?? new Error("保存が中断されました"));
    });
    // A request can reject before the transaction's abort event.
    const work = operation(tx.objectStore(storeName)).catch((error) => {
      try {
        tx!.abort();
      } catch {}
      throw error;
    });
    const [result] = await Promise.all([work, done]);
    return result;
  } catch {
    return failed(
      "storage",
      "端末の保存状態を確認できません。記録を読み直し、現物を確認してください",
    );
  } finally {
    db?.close();
  }
}
function decode(raw: Stored, id: string): Outcome<Session> {
  try {
    if (
      !raw ||
      typeof raw === "string" ||
      raw.schemaVersion !== 1 ||
      raw.sessionId !== id ||
      raw.version !== raw.events.length ||
      !raw.meal.dishes.length ||
      !raw.meal.steps.length ||
      typeof raw.meal.catalogRevision !== "string"
    )
      throw Error();
    const meal = raw.meal;
    for (const d of meal.dishes) {
      if (
        typeof d.name !== "string" ||
        typeof d.recipeId !== "string" ||
        !d.steps.length ||
        !Array.isArray(d.portions) ||
        d.portions.some(
          (p) =>
            typeof p.id !== "string" ||
            typeof p.name !== "string" ||
            typeof p.unit !== "string" ||
            !Number.isFinite(p.amount) ||
            p.amount <= 0,
        ) ||
        (d.weightAdjustment &&
          (!Array.isArray(d.weightAdjustment.scaledIngredientIds) ||
            !d.steps.some((s) =>
              s.take?.includes(d.weightAdjustment!.sourceIngredientId),
            )))
      )
        throw Error();
    }
    for (const s of meal.steps) {
      if (
        !["wait", "active"].includes(s.mode) ||
        typeof s.instruction !== "string" ||
        typeof s.id !== "string" ||
        !Array.isArray(s.dependsOn) ||
        !Array.isArray(s.ingredients) ||
        !s.dependsOn.every((id) =>
          meal.steps.some((other) => other.id === id),
        ) ||
        s.ingredients.some(
          (p) => typeof p.name !== "string" || !Number.isFinite(p.amount),
        ) ||
        !meal.dishes.some((d) => d.dishId === s.dishId)
      )
        throw Error();
    }
    const [first, ...events] = raw.events;
    if (
      first.operation.action !== "startSession" ||
      !Number.isSafeInteger(first.at)
    )
      throw Error();
    let rebuilt = initialSession(
      meal,
      id,
      first.at,
      first.operation.measuredGrams,
    );
    for (const e of events) {
      if (e.operation.action === "startSession") throw Error();
      const r =
        e.operation.action === "recordFeedback"
          ? appendFeedback(rebuilt, rebuilt.version, e.operation.feedback, e.at)
          : transition(
              rebuilt,
              {
                ...e.operation,
                sessionId: id,
                expectedVersion: rebuilt.version,
              },
              e.at,
            );
      if (!r.ok) throw Error();
      rebuilt = r.value;
    }
    if (JSON.stringify(raw) !== JSON.stringify(rebuilt)) throw Error();
    return { ok: true, value: rebuilt };
  } catch {
    return failed(
      "unreadable",
      "保存記録を読み取れません。元の記録を保護するため調理を停止しています",
    );
  }
}
async function currentSession(
  store: IDBObjectStore,
): Promise<Outcome<Session | null>> {
  const id = await read(store, current);
  if (id === undefined) return { ok: true, value: null };
  if (typeof id !== "string")
    return failed("unreadable", "進行中の調理を識別できません");
  const session = decode(await read(store, id), id);
  if (session.ok && session.value.status === "finished")
    return failed("unreadable", "進行中の記録が一致しません");
  return session;
}
function sessionChannel() {
  try {
    return new BroadcastChannel("kitchenops-cooking");
  } catch {
    return undefined;
  } // Focus and writes still reload the current version.
}
function notify(session: Session) {
  const channel = sessionChannel();
  if (channel) {
    channel.postMessage({
      sessionId: session.sessionId,
      version: session.version,
    });
    channel.close();
  }
}
export function watchSessions(onChange: () => void) {
  const channel = sessionChannel();
  if (!channel) return () => {};
  channel.onmessage = onChange;
  return () => channel.close();
}
export const loadCurrentSession = () => transaction("readonly", currentSession);
export const loadSession = (id: string) =>
  transaction("readonly", async (store) => decode(await read(store, id), id));
export async function recordFeedback(
  sessionId: string,
  expectedVersion: number,
  input: FeedbackInput,
  clock: () => number = Date.now,
): Promise<Outcome<Feedback>> {
  const result = await transaction<Session>("readwrite", async (store) => {
    const current = decode(await read(store, sessionId), sessionId);
    if (!current.ok) return current;
    const next = appendFeedback(current.value, expectedVersion, input, clock());
    if (next.ok) store.put(next.value, sessionId);
    return next;
  });
  if (!result.ok) return result;
  notify(result.value);
  return { ok: true, value: savedFeedback(result.value).at(-1)! };
}
export async function startSession(
  meal: CompiledMeal,
  clock: number | (() => number) = Date.now,
  measuredGrams?: Record<string, number>,
): Promise<Outcome<Session>> {
  const result = await transaction<Session>("readwrite", async (store) => {
    const existing = await currentSession(store);
    if (!existing.ok) return existing;
    if (existing.value)
      return {
        ok: false,
        error: { code: "alreadyCooking", sessionId: existing.value.sessionId },
      };
    const problem = capacityProblem(meal);
    if (!meal.dishes.length || !meal.steps.length || problem)
      return {
        ok: false,
        error: {
          code: "invalid",
          message: problem ?? "工程のある献立を選んでください",
        },
      };
    const id =
      "session-" +
      (crypto.randomUUID?.() ??
        Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
          n.toString(16).padStart(8, "0"),
        ).join(""));
    let s: Session;
    try {
      s = initialSession(
        meal,
        id,
        typeof clock === "function" ? clock() : clock,
        measuredGrams,
      );
    } catch (error) {
      return failed(
        "invalid",
        error instanceof Error ? error.message : "実測重量を確認してください",
      );
    }
    store.add(s, id);
    store.put(id, current);
    return { ok: true, value: s };
  });
  if (result.ok) notify(result.value);
  return result;
}
export async function apply(
  command: Command,
  clock: number | (() => number) = Date.now,
): Promise<Outcome<Session>> {
  const result = await transaction<Session>("readwrite", async (store) => {
    const latest = await currentSession(store);
    if (!latest.ok) return latest;
    if (!latest.value || latest.value.sessionId !== command.sessionId)
      return {
        ok: false,
        error: { code: "stale", message: "この調理はすでに終了しました" },
      };
    const next = transition(
      latest.value,
      command,
      typeof clock === "function" ? clock() : clock,
    );
    if (next.ok) {
      store.put(next.value, next.value.sessionId);
      if (next.value.status === "finished") store.delete(current);
    }
    return next;
  });
  if (result.ok) notify(result.value);
  return result;
}
