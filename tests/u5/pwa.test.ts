import { expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { pwaFiles } from "../../scripts/pwa";
import { observeOffline } from "../../src/pwa/registration";
function release(html = "offline") {
  const root = mkdtempSync(".u5-assets-");
  try {
    mkdirSync(join(root, "preview/2"), { recursive: true });
    writeFileSync(join(root, "index.html"), html);
    writeFileSync(join(root, "preview/2/index.html"), "preview");
    return pwaFiles(root, [
      "index.html",
      "preview/2/index.html",
      "private.txt",
    ]);
  } finally {
    rmSync(root, { recursive: true });
  }
}
function worker(opts: { failed?: boolean } = {}) {
  const handlers = new Map<string, (event: unknown) => void>();
  const cache = {
    addAll: vi.fn(async () => {
      if (opts.failed) throw Error("fetch failed");
    }),
    match: vi.fn(async () => new Response("cached")),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ["other-app", "kitchenops-static-v1-prior"]),
    delete: vi.fn(async (key: string) => key.length > 0),
  };
  const clients = { claim: vi.fn() };
  runInNewContext(release().get("sw.js")!, {
    self: {
      addEventListener: (name: string, handler: (event: unknown) => void) =>
        handlers.set(name, handler),
      location: { origin: "https://local.test" },
      clients,
    },
    caches,
    URL,
    Request,
    fetch,
  });
  function call(name: string, event: object = {}) {
    let job;
    const capture = (p: Promise<unknown>) => {
      job = p;
    };
    handlers.get(name)!({ ...event, waitUntil: capture, respondWith: capture });
    return job as Promise<unknown> | undefined;
  }
  return { call, cache, caches, clients };
}
it("ルート・プレビュー・アイコンだけをキャッシュし、未承認のファイルを含めない", () => {
  const a = release();
  expect(a.get("sw.js")).toContain('"/preview/2/"');
  expect(a.get("sw.js")).not.toContain("private.txt");
  expect(JSON.parse(a.get("manifest.webmanifest")!)).toMatchObject({
    start_url: "/",
    display: "standalone",
  });
});
it("内容が同じなら同一世代でHTML変更で別世代になる", () => {
  expect(release("a")).toEqual(release("a"));
  expect(release("a").get("sw.js")).not.toEqual(release("b").get("sw.js"));
});
it("必要な全リクエストに内容の検証値を付ける", async () => {
  const w = worker();
  await w.call("install");
  const req = w.cache.addAll.mock.calls[0] as unknown as [Request[]];
  expect(req[0].every((r) => r.integrity.startsWith("sha256-"))).toBe(true);
});
it("インストール失敗時には旧キャッシュを消さない", async () => {
  const w = worker({ failed: true });
  await expect(w.call("install")).rejects.toThrow();
  expect(w.caches.delete).not.toHaveBeenCalled();
});
it("有効化時に自分の旧世代だけを片づける", async () => {
  const w = worker();
  await w.call("activate");
  expect(w.caches.delete.mock.calls.map((c) => c[0])).toEqual([
    "kitchenops-static-v1-prior",
  ]);
  expect(w.clients.claim).toHaveBeenCalledOnce();
});
it("他オリジン・クエリ・POST・未知のURLを扱わず、既知画面をキャッシュから返す", async () => {
  const w = worker();
  for (const [url, method] of [
    ["https://remote.test/", "GET"],
    ["https://local.test/?private=1", "GET"],
    ["https://local.test/", "POST"],
    ["https://local.test/unknown", "GET"],
  ])
    expect(w.call("fetch", { request: { url, method } })).toBeUndefined();
  expect(
    await (
      (await w.call("fetch", {
        request: {
          url: "https://local.test/preview/2",
          method: "GET",
          mode: "navigate",
        },
      })) as Response
    ).text(),
  ).toBe("cached");
});
it("未対応と登録失敗を表示する", async () => {
  const cb = vi.fn();
  observeOffline(undefined, cb)();
  expect(cb).toHaveBeenCalledWith("unavailable");
  const sw = Object.assign(new EventTarget(), {
    register: vi.fn().mockRejectedValue(Error()),
  });
  const stop = observeOffline(sw as unknown as ServiceWorkerContainer, cb);
  await vi.waitFor(() => expect(cb).toHaveBeenCalledTimes(2));
  stop();
});
it("有効化され制御を取得してから準備完了とする", async () => {
  const reg = Object.assign(new EventTarget(), {
    installing: new EventTarget(),
  });
  const sw = Object.assign(new EventTarget(), {
    register: vi.fn().mockResolvedValue(reg),
    controller: null as null | EventTarget,
  });
  const cb = vi.fn();
  const stop = observeOffline(sw as unknown as ServiceWorkerContainer, cb);
  await vi.waitFor(() => expect(cb).toHaveBeenCalledWith("preparing"));
  sw.controller = Object.assign(new EventTarget(), {
    state: "activated",
    scriptURL: "https://local.test/other/sw.js",
  });
  sw.dispatchEvent(new Event("controllerchange"));
  expect(cb).toHaveBeenLastCalledWith("preparing");
  sw.controller = Object.assign(new EventTarget(), {
    state: "activated",
    scriptURL: "https://local.test/sw.js",
  });
  sw.dispatchEvent(new Event("controllerchange"));
  expect(cb).toHaveBeenLastCalledWith("ready");
  stop();
});
