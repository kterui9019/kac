// リポジトリ直下の images/ を dist/images/ にコピーする（vite build の後に実行）。
import { existsSync, cpSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'images')
const dest = join(root, 'dist', 'images')
if (existsSync(src)) {
  cpSync(src, dest, { recursive: true })
  console.log('images copied to dist/images')
} else {
  console.log('no images/ directory, skipping')
}
