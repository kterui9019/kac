import type { CompiledMeal } from "../domain/types";
import type { Operation, Outcome, Session } from "./types";
import * as storage from "./storage";
import { selectNext } from "../scheduler";

type State = {
  session: Session | null;
  busy: boolean;
  error: string;
  checkAddition: string | null;
};
type UserOperation =
  | Operation
  | {
      action: "startSession";
      meal: CompiledMeal;
      measuredGrams?: Record<string, number>;
    }
  | {
      action: "observeAddition";
      stepId: string;
      observed: "added" | "notAdded" | "unknown";
    };

// The last committed snapshot can prove an addition, but cannot prove the cook has not yet made it.
// Derive this on first read even when storage was unavailable for the failed write.
function pendingAddition(session: Session | null, now: number) {
  if (!session || session.hold || session.status === "finished") return null;
  const next = selectNext(session.meal, { ...session, status: "cooking" }, now);
  if (next.current === "start" && next.overlap) return null; // 並行作業は開始を記録してから実施する。
  return (
    session.meal.steps.find(
      (s) => s.id === next.stepId && s.action === "measure",
    )?.id ?? null
  );
}
type Storage = Pick<
  typeof storage,
  "loadCurrentSession" | "startSession" | "loadSession" | "apply"
>;

// One owner for the read/write ordering: an earlier read cannot put an obsolete card back on screen.
export class CookingController {
  private state: State = {
    session: null,
    busy: true,
    error: "",
    checkAddition: null,
  };
  private sequence = 0;
  private writing = false;
  private reloadPending = false;
  private listeners = new Set<() => void>();
  constructor(
    private api: Storage = storage,
    private clock = Date.now,
  ) {}
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(value: Partial<State>) {
    this.state = { ...this.state, ...value };
    this.listeners.forEach((fn) => fn());
  }
  async reload(clearError = false, finishedId?: string) {
    if (this.writing) {
      this.reloadPending = true;
      return;
    }
    const seq = ++this.sequence;
    const previous = this.state.session;
    this.update({ busy: true });
    const latest = finishedId
      ? await this.api.loadSession(finishedId)
      : await this.api.loadCurrentSession();
    if (finishedId && latest.ok && latest.value?.status !== "finished") {
      if (seq === this.sequence)
        this.update({
          busy: false,
          error: "完了した調理記録を確認してください",
        });
      return;
    }
    if (seq !== this.sequence) return;
    // Another tab may have finished this session while we were showing its last card.
    const result =
      latest.ok && !latest.value && previous
        ? await this.api.loadSession(previous.sessionId)
        : latest;
    if (seq !== this.sequence) return;
    if (result.ok) {
      const pending = pendingAddition(result.value, this.clock());
      const restored = result.value?.sessionId !== previous?.sessionId;
      this.update({
        session: result.value,
        checkAddition:
          restored || this.state.error || pending === this.state.checkAddition
            ? pending
            : null,
        busy: false,
        ...(clearError && { error: "" }),
      });
    } else
      this.update({
        busy: false,
        error:
          result.error.code === "alreadyCooking"
            ? "調理中の記録を確認してください"
            : result.error.message,
      });
  }
  async act(operation: UserOperation, shownSession = this.state.session) {
    const { session, busy, error } = this.state;
    if (busy || error) return;
    const check = this.state.checkAddition;
    if (operation.action === "observeAddition") {
      if (!check || operation.stepId !== check || !shownSession) return;
    } else if (
      check &&
      operation.action !== "confirmWait" &&
      operation.action !== "pause" &&
      operation.action !== "resume"
    )
      return;
    ++this.sequence;
    this.writing = true;
    this.update({ busy: true });
    let result: Outcome<Session>;
    let openedExisting = false;
    try {
      if (operation.action === "startSession")
        result = await this.api.startSession(
          operation.meal,
          this.clock,
          operation.measuredGrams,
        );
      else if (session && shownSession) {
        let op: Operation;
        if (operation.action === "observeAddition") {
          const { stepId, observed } = operation;
          if (observed === "added") {
            op = {
              action:
                shownSession.steps[stepId].state === "active"
                  ? "completeStep"
                  : "perform",
              stepId,
              confirmation: "現物で投入済みを確認",
            };
          } else
            op = {
              action: observed === "notAdded" ? "confirmNotAdded" : "hold",
              stepId,
            };
        } else op = operation;
        result = await this.api.apply(
          {
            ...op,
            sessionId: shownSession.sessionId,
            expectedVersion: shownSession.version,
          },
          this.clock,
        );
      } else {
        this.update({ busy: false });
        return;
      }
      if (!result.ok && result.error.code === "alreadyCooking") {
        openedExisting = true;
        result = await this.api.loadSession(result.error.sessionId);
      }
    } catch {
      result = {
        ok: false,
        error: {
          code: "storage",
          message: "保存結果が不明です。現物と最新の投入履歴を確認してください",
        },
      };
    } finally {
      this.writing = false;
    }
    const refresh = this.reloadPending || !result.ok;
    this.reloadPending = false;
    if (result.ok) {
      const pending = pendingAddition(result.value, this.clock());
      const stillChecking =
        operation.action !== "observeAddition" && check === pending;
      this.update({
        session: result.value,
        busy: refresh,
        error: "",
        checkAddition: openedExisting || stillChecking ? pending : null,
      });
    } else {
      this.update({
        checkAddition: pendingAddition(session, this.clock()),
        error:
          result.error.code === "alreadyCooking"
            ? "進行中の調理を読み直してください"
            : result.error.message,
      });
    }
    if (refresh) await this.reload();
  }
  closeFinished = () => {
    if (this.state.session?.status === "finished")
      this.update({ session: null });
  };
}
