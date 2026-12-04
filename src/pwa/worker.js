/* Replaced by the static build with the verified assets for this generation. */
const release = "__KITCHENOPS_RELEASE__";
const assets = new Map(release.assets);
// Preserve the original root cache namespace. Scoped installs use a disjoint one.
const prefix =
  release.scope === "/"
    ? "kitchenops-static-v1-"
    : "kitchenops-scoped-v1:" + release.scope + ":";
const name = prefix + release.hash;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      // addAll commits the complete set together; integrity binds HTML and its chunks.
      await cache.addAll(
        [...assets].map(
          ([path, integrity]) =>
            new Request(new URL(path, self.location.origin), {
              integrity,
              cache: "reload",
              credentials: "same-origin",
              redirect: "error",
            }),
        ),
      );
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((key) => key.startsWith(prefix) && key !== name)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search
  )
    return;
  let path = url.pathname;
  if (
    !assets.has(path) &&
    request.mode === "navigate" &&
    assets.has(path + "/")
  )
    path += "/";
  if (!assets.has(path)) return;
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(name)).match(path);
      return cached || fetch(request);
    })(),
  );
});
