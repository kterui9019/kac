import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
const { values } = parseArgs({
  options: {
    port: { type: "string", default: "3000" },
    host: { type: "string", default: "127.0.0.1" },
  },
});
const base = resolve(
    process.env.KITCHENOPS_TEST_FIXTURES === "1" ? "out-e2e" : "out",
  ),
  mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript",
    ".webmanifest": "application/manifest+json",
    ".css": "text/css",
    ".json": "application/json",
    ".md": "text/markdown; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
  };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    let path = resolve(base, "." + pathname);
    if (path !== base && !path.startsWith(base + sep))
      throw new Error("invalid path");
    if ((await stat(path)).isDirectory()) path = join(path, "index.html");
    if (!(await stat(path)).isFile()) throw new Error("missing");
    res.setHeader(
      "Content-Type",
      mime[extname(path)] ?? "application/octet-stream",
    );
    if (pathname === "/sw.js") res.setHeader("Cache-Control", "no-cache");
    const stream = createReadStream(path);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
server.listen(Number(values.port), values.host, () =>
  console.log("KitchenOps http://" + values.host + ":" + values.port),
);
