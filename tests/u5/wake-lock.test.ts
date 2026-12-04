import { expect, it, vi } from "vitest";
import { keepScreenAwake } from "../../src/pwa/wake-lock";
function fixture() {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const lock = Object.assign(new EventTarget(), {
    release: vi.fn().mockResolvedValue(undefined),
  });
  const api = { request: vi.fn().mockResolvedValue(lock) };
  const cb = vi.fn();
  return { doc, lock, api, cb };
}
it("未対応なら画面を開く旨を案内する", () => {
  const { doc, cb } = fixture();
  keepScreenAwake(doc, undefined, cb)();
  expect(cb).toHaveBeenCalledWith(true);
});
it("取得拒否でも進行できる", async () => {
  const { doc, api, cb } = fixture();
  api.request.mockRejectedValue(Error());
  const end = keepScreenAwake(doc, api, cb);
  await vi.waitFor(() => expect(cb).toHaveBeenCalledWith(true));
  end();
});
it("可視のとき一度取得して離脱で解放する", async () => {
  const { doc, api, lock, cb } = fixture();
  const end = keepScreenAwake(doc, api, cb);
  doc.dispatchEvent(new Event("visibilitychange"));
  await vi.waitFor(() => expect(cb).toHaveBeenCalledWith(false));
  expect(api.request).toHaveBeenCalledTimes(1);
  end();
  expect(lock.release).toHaveBeenCalledOnce();
});
it("非表示時に解放して戻ったら再取得する", async () => {
  const { doc, api, lock, cb } = fixture();
  const end = keepScreenAwake(doc, api, cb);
  await vi.waitFor(() => expect(cb).toHaveBeenCalledWith(false));
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(lock.release).toHaveBeenCalledOnce();
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(api.request).toHaveBeenCalledTimes(2);
  end();
});
it("離脱後の遅延応答を解放する", async () => {
  const { doc, api, lock, cb } = fixture();
  const end = keepScreenAwake(doc, api, cb);
  end();
  await vi.waitFor(() => expect(lock.release).toHaveBeenCalledOnce());
  expect(cb).not.toHaveBeenCalled();
});
it("OS側からの解除を表示する", async () => {
  const { doc, api, lock, cb } = fixture();
  const end = keepScreenAwake(doc, api, cb);
  await vi.waitFor(() => expect(cb).toHaveBeenCalledWith(false));
  lock.dispatchEvent(new Event("release"));
  expect(cb).toHaveBeenLastCalledWith(true);
  end();
});
