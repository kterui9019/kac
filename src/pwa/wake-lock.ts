/** Keep at most one request for the current visible lifetime. */
export function keepScreenAwake(
  doc: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">,
  api: Pick<WakeLock, "request"> | undefined,
  unavailable: (value: boolean) => void,
) {
  let generation = 0,
    disposed = false,
    pending = false,
    held: WakeLockSentinel | undefined;
  function release() {
    generation++;
    pending = false;
    const old = held;
    held = undefined;
    if (old) void old.release().catch(() => {});
  }
  async function visible() {
    if (disposed) return;
    if (doc.hidden) {
      release();
      return;
    }
    if (!api) {
      unavailable(true);
      return;
    }
    if (pending || held) return;
    const token = generation;
    pending = true;
    try {
      const lock = await api.request("screen");
      if (disposed || token !== generation || doc.hidden) {
        await lock.release();
        return;
      }
      held = lock;
      lock.addEventListener(
        "release",
        () => {
          if (held === lock) {
            held = undefined;
            unavailable(true);
          }
        },
        { once: true },
      );
      unavailable(false);
    } catch {
      if (!disposed && token === generation) unavailable(true);
    } finally {
      if (token === generation) pending = false;
    }
  }
  doc.addEventListener("visibilitychange", visible);
  void visible();
  return () => {
    disposed = true;
    doc.removeEventListener("visibilitychange", visible);
    release();
  };
}
