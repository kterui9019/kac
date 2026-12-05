// data/ 以下の YAML を読み込み、src/generated/data.json にまとめる。
// アプリはこの JSON だけを参照する（YAML が正本）。
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'data')

const recipeFiles = readdirSync(join(dataDir, 'recipes'))
  .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
  .sort()
const recipes = recipeFiles
  .map((f) => yaml.load(readFileSync(join(dataDir, 'recipes', f), 'utf8')))
  // このアプリのスキーマ（slug と ingredients を持つもの）だけを取り込む
  .filter((r) => r && typeof r.slug === 'string' && Array.isArray(r.ingredients))
const plan = yaml.load(readFileSync(join(dataDir, 'plan.yaml'), 'utf8')) ?? []
const inventory = yaml.load(readFileSync(join(dataDir, 'inventory.yaml'), 'utf8')) ?? []

const outDir = join(root, 'src', 'generated')
mkdirSync(outDir, { recursive: true })
writeFileSync(
  join(outDir, 'data.json'),
  JSON.stringify({ recipes, plan, inventory }, null, 2),
)
console.log(
  `data.json generated: ${recipes.length} recipes, ${plan.length} plan days, ${inventory.length} inventory items`,
)
