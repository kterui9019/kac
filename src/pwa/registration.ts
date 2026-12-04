import { appRoot } from "../app-path";

export type OfflineState = "preparing" | "ready" | "unavailable";
export function observeOffline(
  sw: ServiceWorkerContainer | undefined,
  publish: (value: OfflineState) => void,
) {
  let disposed = false,
    registration: ServiceWorkerRegistration | undefined;
  const workers = new Set<ServiceWorker>();
  function controlsApp() {
    const controller = sw?.controller;
    return (
      controller?.state === "activated" &&
      new URL(controller.scriptURL).pathname === appRoot + "sw.js"
    );
  }
  function report() {
    if (disposed) return;
    if (controlsApp()) publish("ready");
    else if (
      registration &&
      !registration.installing &&
      !registration.waiting &&
      !registration.active
    )
      publish("unavailable");
    else publish("preparing");
  }
  function observe() {
    for (const worker of [
      registration?.installing,
      registration?.waiting,
      registration?.active,
      sw?.controller,
    ]) {
      if (worker && !workers.has(worker)) {
        workers.add(worker);
        worker.addEventListener("statechange", observe);
      }
    }
    report();
  }
  if (!sw) {
    publish("unavailable");
    return () => {};
  }
  sw.addEventListener("controllerchange", observe);
  void sw
    .register(appRoot + "sw.js", { scope: appRoot, updateViaCache: "none" })
    .then((reg) => {
      if (disposed) return;
      registration = reg;
      reg.addEventListener("updatefound", observe);
      observe();
    })
    .catch(() => {
      if (!disposed) publish(controlsApp() ? "ready" : "unavailable");
    });
  return () => {
    disposed = true;
    sw.removeEventListener("controllerchange", observe);
    registration?.removeEventListener("updatefound", observe);
    for (const worker of workers)
      worker.removeEventListener("statechange", observe);
  };
}
