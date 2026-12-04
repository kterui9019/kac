import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { appRoot } from "../src/app-path";

const manifest = {
  id: appRoot,
  name: "KitchenOps",
  short_name: "KitchenOps",
  lang: "ja",
  start_url: appRoot,
  scope: appRoot,
  display: "standalone",
  background_color: "#faf9f4",
  theme_color: "#183c30",
  icons: [
    ...[192, 512].map((size) => ({
      src: appRoot + "kitchenops-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any maskable",
    })),
    {
      src: appRoot + "kitchenops.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "any maskable",
    },
  ],
};
const icon = readFileSync(
  new URL("../src/pwa/kitchenops.svg", import.meta.url),
  "utf8",
);
export const rasterIcons = new Map(
  [192, 512].map((size) => {
    const path = "kitchenops-" + size + ".png";
    return [
      path,
      readFileSync(new URL("../src/pwa/" + path, import.meta.url)),
    ] as const;
  }),
);
const hash = (value: Buffer | string) =>
  createHash("sha256").update(value).digest("base64");
const template = readFileSync(
  new URL("../src/pwa/worker.js", import.meta.url),
  "utf8",
);
export function pwaFiles(output: string, approvedFiles: string[]) {
  const generated = new Map([
    ["manifest.webmanifest", JSON.stringify(manifest) + "\n"],
    ["kitchenops.svg", icon],
  ]);
  const assets: [string, string][] = [];
  for (const file of [
    ...new Set([...approvedFiles, ...generated.keys(), ...rasterIcons.keys()]),
  ].sort()) {
    // Only complete app documents, assets and reviewed shopping files are necessary offline.
    if (
      !file.endsWith("/index.html") &&
      file !== "index.html" &&
      !file.startsWith("_next/static/") &&
      !file.startsWith("shopping/") &&
      !generated.has(file) &&
      !rasterIcons.has(file)
    )
      continue;
    if (file.startsWith("404/") || file.startsWith("_not-found/")) continue;
    const path = appRoot + file.replace(/(^|\/)index\.html$/, "$1");
    const body =
      generated.get(file) ??
      rasterIcons.get(file) ??
      readFileSync(join(output, file));
    assets.push([path, "sha256-" + hash(body)]);
  }
  const release = {
    scope: appRoot,
    assets,
    hash: createHash("sha256")
      .update(template)
      .update(JSON.stringify(assets))
      .digest("hex"),
  };
  generated.set(
    "sw.js",
    template.replace('"__KITCHENOPS_RELEASE__"', () => JSON.stringify(release)),
  );
  return generated;
}
