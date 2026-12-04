import {
  existsSync,
  readdirSync,
  lstatSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { loadInputs, weekFiles } from "./catalog";
import { makeCatalog } from "../src/compiler";
import { dirname, join, resolve } from "node:path";
import { pwaFiles, rasterIcons } from "./pwa";
import { fileURLToPath } from "node:url";

// These concrete paths are the reviewed U1 routes and their Next.js payloads.
export const routeFiles = [
  "index.html",
  "index.txt",
  "__next._tree.txt",
  "__next.__PAGE__.txt",
  "404.html",
  "404/index.html",
  "_not-found/index.html",
  "_not-found/index.txt",
  "_not-found/__next._tree.txt",
  "_not-found/__next._not-found.__PAGE__.txt",
  "preview/2/index.html",
  "preview/2/index.txt",
  "preview/2/__next._tree.txt",
  "preview/2/__next.preview.$d$servings.__PAGE__.txt",
];
function files(root: string, dir = ""): string[] {
  if (!lstatSync(join(root, dir)).isDirectory())
    throw new Error("通常のディレクトリが必要です: " + join(root, dir));
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = dir ? dir + "/" + entry.name : entry.name;
      if (entry.isDirectory()) return files(root, path);
      if (!entry.isFile()) throw new Error("通常ファイルが必要です: " + path);
      return [path];
    },
  );
}
export function verifyExport(
  root = ".",
  shoppingAssets = new Map<string, string>(),
  offlineAssets = new Map<string, string | Buffer>(),
) {
  // No public/ input files have been approved for this release.
  const publicDir = join(root, "public");
  if (existsSync(publicDir) && files(publicDir).length)
    throw new Error("公開入力に未登録のファイルがあります");
  const frameworkDir = join(root, ".next/static"),
    output = join(root, "out");
  const allowed = new Set(routeFiles);
  for (const [file, content] of shoppingAssets) {
    allowed.add(file);
    if (readFileSync(join(output, file), "utf8") !== content)
      throw Error("買い物リストがカタログと一致しません: " + file);
  }
  // Match chunk paths and bytes against the compiler's own build directory.
  for (const file of files(frameworkDir)) {
    const path = "_next/static/" + file;
    allowed.add(path);
    if (
      !lstatSync(join(output, path)).isFile() ||
      !readFileSync(join(output, path)).equals(
        readFileSync(join(frameworkDir, file)),
      )
    )
      throw new Error("ビルドと異なる資産です: " + path);
  }
  for (const [path, content] of offlineAssets) {
    allowed.add(path);
    if (!readFileSync(join(output, path)).equals(Buffer.from(content)))
      throw Error("PWA資産がビルドと一致しません: " + path);
  }
  for (const path of files(output))
    if (!allowed.delete(path)) throw new Error("未登録の配布ファイル: " + path);
  if (allowed.size)
    throw new Error("配布ファイルの不足: " + [...allowed].join("、"));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const revision = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const catalog = makeCatalog(loadInputs("data", true), revision);
  const generated = JSON.parse(readFileSync("generated/catalog.json", "utf8"));
  if (generated.catalogRevision !== revision)
    throw Error("カタログのリビジョンが一致しません");
  const assets = weekFiles(catalog);
  // Validate the complete set before staging any file into the built site.
  for (const [file, body] of assets)
    if (readFileSync(join("generated", file), "utf8") !== body)
      throw Error("週別ファイルの内容・リビジョンが一致しません: " + file);
  const fixture = process.env.KITCHENOPS_TEST_FIXTURES === "1";
  if (process.argv.includes("--stage-shopping"))
    for (const [file, body] of assets) {
      const target = join(fixture ? "out-e2e" : "out", file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, body);
    }
  const output = fixture ? "out-e2e" : "out";
  const routes = fixture
    ? files(output).filter((f) => /^preview\/\d+\/index\.html$/.test(f))
    : [];
  const staticPaths = files(".next/static").map((f) => "_next/static/" + f);
  const offline = new Map<string, string | Buffer>([
    ...pwaFiles(output, [
      ...routeFiles,
      ...routes,
      ...staticPaths,
      ...assets.keys(),
    ]),
    ...rasterIcons,
  ]);
  if (process.argv.includes("--stage-shopping")) {
    for (const [path, body] of offline) writeFileSync(join(output, path), body);
  }
  if (!fixture) verifyExport(".", assets, offline);
}
