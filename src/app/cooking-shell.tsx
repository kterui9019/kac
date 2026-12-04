"use client";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CompiledMeal } from "../domain/types";
import { CookingController } from "../runtime/controller";
import { watchSessions } from "../runtime/storage";
import { CookingView } from "./cooking-view";
import { keepScreenAwake } from "../pwa/wake-lock";
import { appRoot } from "../app-path";

export function CookingShell({
  meal,
  heading,
  measuredGrams,
  invalidWeight = false,
  children,
  browse,
  resume = false,
  onEnter,
}: {
  meal?: CompiledMeal;
  heading?: ReactNode;
  measuredGrams?: Record<string, number>;
  invalidWeight?: boolean;
  children?: (canEditWeights: boolean) => ReactNode;
  browse?: () => void;
  resume?: boolean;
  onEnter?: () => void;
}) {
  const [controller] = useState(() => new CookingController());
  const [entered, setEntered] = useState(!browse || resume);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
    controller.snapshot,
  );
  const [now, setNow] = useState(0);
  useEffect(() => {
    const reload = () => {
      void controller.reload(
        false,
        location.hash.startsWith("#finished/")
          ? location.hash.slice(10)
          : undefined,
      );
      setNow(Date.now());
    };
    const visible = () => {
      if (!document.hidden) reload();
    };
    const stop = watchSessions(reload);
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", visible);
    reload();
    return () => {
      stop();
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [controller]);
  const cooking = state.session?.status === "cooking";
  const status = state.session?.status;
  const sessionId = state.session?.sessionId;
  useEffect(() => {
    if (entered && status === "finished" && sessionId)
      history.replaceState(null, "", appRoot + "#finished/" + sessionId);
  }, [entered, status, sessionId]);
  useEffect(() => {
    if (!status || status === "finished") return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [status]); // timer display also runs during a pause
  const [lockUnavailable, setLockUnavailable] = useState(false);
  useEffect(() => {
    if (entered && cooking)
      return keepScreenAwake(document, navigator.wakeLock, setLockUnavailable);
  }, [entered, cooking]);
  const { session } = state;
  const notice = state.error && (
    <div className="warning" role="alert">
      <p>{state.error}</p>
      <button
        disabled={state.busy}
        onClick={() =>
          void controller.reload(
            true,
            location.hash.startsWith("#finished/")
              ? location.hash.slice(10)
              : undefined,
          )
        }
      >
        現物を確認して記録を読み直す
      </button>
    </div>
  );
  if (!session || !entered)
    return (
      <main>
        {browse && (
          <button data-testid="back-week" className="back" onClick={browse}>
            ‹ 週間献立
          </button>
        )}
        {heading}
        {notice}
        {session && (
          <p className="running-clock">
            {session.meal.date}の
            {session.meal.dishes.map((d) => d.name).join("・")}を調理中です。
          </p>
        )}
        {meal || session ? (
          <button
            className="primary launch"
            data-testid="open-cooking"
            disabled={
              state.busy || !!state.error || (!session && invalidWeight)
            }
            onClick={async () => {
              if (!session && meal)
                await controller.act({
                  action: "startSession",
                  meal,
                  measuredGrams,
                });
              if (controller.snapshot().session) {
                setEntered(true);
                onEnter?.();
              }
            }}
          >
            {session ? "進行中の調理を再開" : "調理を開始"}
          </button>
        ) : (
          <p>
            {state.busy ? "調理記録を確認中…" : "再開する調理はありません。"}
          </p>
        )}
        {children?.(!state.busy && !state.error && !session)}
      </main>
    );
  return (
    <main className="cooking">
      {notice}
      {cooking && lockUnavailable && (
        <p className="hint">
          画面ロック中は通知されないことがあります。調理中は画面を開いてください。
        </p>
      )}
      <CookingView
        key={session.sessionId}
        session={session}
        now={now}
        checkAddition={state.checkAddition}
        observe={(stepId, observed) =>
          void controller.act(
            { action: "observeAddition", stepId, observed },
            session,
          )
        }
        disabled={state.busy || !!state.error}
        act={(op) => {
          setNow(Date.now());
          void controller.act(op, session);
        }}
        onClose={() => {
          controller.closeFinished();
          if (browse) browse();
          else {
            history.replaceState(null, "", appRoot);
            location.reload();
          }
        }}
      />
      {browse && status !== "finished" && (
        <button data-testid="browse-week" className="back" onClick={browse}>
          週間献立を見る
        </button>
      )}
    </main>
  );
}
