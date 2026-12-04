import { vi } from "vitest";
export function requests(records = new Map<string, unknown>()) {
  let failRead = false;
  const get = (key: string) => {
    const req = {
      result: structuredClone(records.get(key)),
      onsuccess: () => {},
      onerror: () => {},
      error: new Error("read"),
    };
    queueMicrotask(() => (failRead ? req.onerror() : req.onsuccess()));
    return req;
  };
  const save = (value: unknown, key: string) =>
    records.set(key, structuredClone(value));
  const store = {
    get,
    put: save,
    add: save,
    delete: (key: string) => records.delete(key),
  };
  const db = {
    close: () => {},
    createObjectStore: () => {},
    transaction: () => {
      const tx = {
        objectStore: () => store,
        oncomplete: () => {},
        onabort: () => {},
        abort() {
          this.onabort();
        },
      };
      setTimeout(() => tx.oncomplete(), 0);
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const req = {
        result: db,
        onupgradeneeded: () => {},
        onsuccess: () => {},
      };
      queueMicrotask(() => {
        req.onupgradeneeded();
        req.onsuccess();
      });
      return req;
    },
  });
  return {
    records,
    denyReads: () => {
      failRead = true;
    },
  };
}
