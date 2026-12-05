import { useEffect, useMemo, useState} from 'react'
import rawData from './generated/data.json'

interface Ingredient {
name: string
amount: string
note?: string
}
interface Recipe {
slug: string
title: string
subtitle?: string
image?: string
equipment?: string
handsOnMin?: number
totalMin?: number
costYen?: number
ingredients: Ingredient[]
steps: string[]
childNote?: string
nutritionNote?: string
}
interface PlanDay {
date: string
recipe: string
note?: string
done?: boolean
}
interface InventoryItem {
name: string
qty: number
unit: string
storage: string
expiresOn?: string
note?: string
}

const recipes = (rawData as { recipes: Recipe[]}).recipes
const plan = (rawData as { plan: PlanDay[]}).plan
const inventory = (rawData as { inventory: InventoryItem[]}).inventory
const recipeBySlug = new Map(recipes.map((r) => [r.slug, r]))

const WD = ['日', '月', '火', '水', '木', '金', '土']
function parseDate(s: string) {
return new Date(`${s}T12:00:00`)
}
function fmtMD(d: Date) {
return `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）`
}
function weekStartKey(s: string) {
const d = parseDate(s)
const diff = (d.getDay() - 4 + 7) % 7 // 木曜始まり
d.setDate(d.getDate() - diff)
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
d.getDate(),
).padStart(2, '0')}`
}

type Route =
| { name: 'plan'}
| { name: 'recipes'}
| { name: 'recipe'; slug: string}
| { name: 'inventory'}

function routeFromHash(): Route {
const h = window.location.hash.replace(/^#\/?/, '')
if (h === 'recipes') return { name: 'recipes'}
if (h === 'inventory') return { name: 'inventory'}
if (h.startsWith('recipe/')) return { name: 'recipe', slug: h.slice('recipe/'.length)}
return { name: 'plan'}
}

function SectionTitle({ children}: { children: React.ReactNode}) {
return (
<h2 className="font-display text-lg font-semibold mt-8 mb-3 flex items-center gap-2">
<span className="inline-block w-1.5 h-5 bg-vermilion rounded-full" />
{children}
</h2>
)
}

function PlanView() {
const weeks = useMemo(() => {
const map = new Map<string, PlanDay[]>()
for (const day of plan) {
const key = weekStartKey(day.date)
if (!map.has(key)) map.set(key, [])
map.get(key)!.push(day)
}
return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
}, [])
return (
<div>
{weeks.map(([start, days]) => {
const startD = parseDate(start)
const endD = new Date(startD)
endD.setDate(endD.getDate() + 6)
return (
<section key={start} className="mb-8">
<h2 className="font-display text-base font-semibold text-matcha mb-2">
{fmtMD(startD)} 〜 {fmtMD(endD)} の週
</h2>
<div className="border border-line rounded-[14px] overflow-hidden divide-y divide-line bg-paper">
{days.map((day) => {
const recipe = recipeBySlug.get(day.recipe)
return (
<a
key={day.date}
href={recipe? `#/recipe/${recipe.slug}`: undefined}
className="flex items-baseline gap-3 px-4 py-3 hover:bg-sand/60 transition-colors"
>
<span className="shrink-0 w-16 text-sm text-ink/60">
{fmtMD(parseDate(day.date))}
</span>
<span className="flex-1 min-w-0">
<span className="font-medium">{recipe?.title?? day.recipe}</span>
{day.note && (
<span className="block text-xs text-ink/55 mt-0.5">{day.note}</span>
)}
</span>
{day.done && (
<span className="shrink-0 text-xs text-white bg-matcha rounded-full px-2 py-0.5">
済
</span>
)}
</a>
)
})}
</div>
</section>
)
})}
</div>
)
}

function RecipeImage({ recipe, className}: { recipe: Recipe; className?: string}) {
const [failed, setFailed] = useState(false)
if (!recipe.image || failed) return null
return (
<img
src={recipe.image}
alt={recipe.title}
className={className}
onError={() => setFailed(true)}
loading="lazy"
/>
)
}

function RecipeList() {
return (
<div className="grid gap-3 sm:grid-cols-2">
{recipes.map((r) => (
<a
key={r.slug}
href={`#/recipe/${r.slug}`}
className="border border-line rounded-[14px] overflow-hidden bg-paper hover:bg-sand/60 transition-colors"
>
<RecipeImage recipe={r} className="w-full h-36 object-cover" />
<div className="p-4">
<div className="font-display font-semibold leading-snug">{r.title}</div>
{r.subtitle && (
<div className="text-xs text-ink/55 mt-1 line-clamp-2">{r.subtitle}</div>
)}
<div className="text-xs text-ink/60 mt-2">
{r.totalMin!= null && <span>合計 {r.totalMin}分</span>}
{r.handsOnMin!= null && <span> ・ 手作業 {r.handsOnMin}分</span>}
{r.costYen!= null && <span> ・ 約{r.costYen.toLocaleString()}円</span>}
</div>
</div>
</a>
))}
</div>
)
}

function groupIngredients(ingredients: Ingredient[]) {
const groups: { group: string | null; items: { name: string; amount: string; note?: string}[]}[] = []
for (const ing of ingredients) {
const m = ing.name.match(/^(.*)$/)
const group = m? m[1]: null
const name = m? m[2]: ing.name
const last = groups[groups.length - 1]
if (last && last.group === group) {
last.items.push({ name, amount: ing.amount, note: ing.note})
} else {
groups.push({ group, items: [{ name, amount: ing.amount, note: ing.note}]})
}
}
return groups
}

function RecipeDetail({ slug}: { slug: string}) {
const recipe = recipeBySlug.get(slug)
if (!recipe) {
return (
<div>
<p>レシピが見つかりませんでした。</p>
<a href="#/recipes" className="text-vermilion underline">
レシピ一覧へ
</a>
</div>
)
}
const groups = groupIngredients(recipe.ingredients)
return (
<article>
<a href="#/recipes" className="text-sm text-vermilion">
← レシピ一覧
</a>
<RecipeImage recipe={recipe} className="w-full max-h-64 object-cover rounded-[14px] mt-3" />
<h1 className="font-display text-2xl font-bold mt-4 leading-snug">{recipe.title}</h1>
{recipe.subtitle && <p className="text-sm text-ink/60 mt-2">{recipe.subtitle}</p>}
<div className="flex flex-wrap gap-2 mt-4">
{recipe.equipment && (
<span className="text-xs bg-sand rounded-full px-3 py-1">{recipe.equipment}</span>
)}
{recipe.totalMin!= null && (
<span className="text-xs bg-sand rounded-full px-3 py-1">合計 {recipe.totalMin}分</span>
)}
{recipe.handsOnMin!= null && (
<span className="text-xs bg-sand rounded-full px-3 py-1">
手作業 {recipe.handsOnMin}分
</span>
)}
{recipe.costYen!= null && (
<span className="text-xs bg-sand rounded-full px-3 py-1">
約{recipe.costYen.toLocaleString()}円
</span>
)}
</div>

<SectionTitle>材料</SectionTitle>
<div className="space-y-4">
{groups.map((g, gi) => (
<div key={gi}>
{g.group && (
<div className="font-display font-semibold text-sm mb-1">■ {g.group}</div>
)}
<ul className="border border-line rounded-[14px] divide-y divide-line overflow-hidden">
{g.items.map((item, ii) => (
<li key={ii} className="px-4 py-2 text-sm flex gap-2">
<span className="flex-1">
{item.name}
{item.note && <span className="text-ink/55">（{item.note}）</span>}
</span>
<span className="shrink-0 font-medium">{item.amount}</span>
</li>
))}
</ul>
</div>
))}
</div>

<SectionTitle>手順</SectionTitle>
<ul className="space-y-2">
{recipe.steps.map((step, i) => (
<li key={i} className="text-sm leading-relaxed flex gap-2">
<span className="shrink-0 text-vermilion">・</span>
<span>{step}</span>
</li>
))}
</ul>

{recipe.childNote && (
<>
<SectionTitle>子ども対応</SectionTitle>
<p className="text-sm leading-relaxed">{recipe.childNote}</p>
</>
)}
{recipe.nutritionNote && (
<>
<SectionTitle>栄養メモ</SectionTitle>
<p className="text-sm leading-relaxed">{recipe.nutritionNote}</p>
</>
)}
</article>
)
}

const STORAGE_LABELS: Record<string, string> = {
freezer: '冷凍',
fridge: '冷蔵',
pantry: '常温',
}

function InventoryView() {
if (inventory.length === 0) return <p className="text-sm text-ink/60">在庫はありません。</p>
return (
<div className="border border-line rounded-[14px] overflow-hidden divide-y divide-line">
{inventory.map((item, i) => (
<div key={i} className="px-4 py-3 flex items-baseline gap-3">
<span className="flex-1 min-w-0">
<span className="font-medium">{item.name}</span>
{item.note && <span className="block text-xs text-ink/55 mt-0.5">{item.note}</span>}
</span>
<span className="shrink-0 text-sm">
{item.qty}
{item.unit}
</span>
<span className="shrink-0 text-xs bg-sand rounded-full px-2 py-0.5">
{STORAGE_LABELS[item.storage]?? item.storage}
</span>
{item.expiresOn && (
<span className="shrink-0 text-xs text-ink/60">〜{item.expiresOn}</span>
)}
</div>
))}
</div>
)
}

export default function App() {
const [route, setRoute] = useState<Route>(() => routeFromHash())
useEffect(() => {
const onChange = () => {
setRoute(routeFromHash())
window.scrollTo(0, 0)
}
window.addEventListener('hashchange', onChange)
return () => window.removeEventListener('hashchange', onChange)
}, [])

const tab = (label: string, href: string, active: boolean) => (
<a
href={href}
className={`px-4 py-1.5 rounded-full text-sm ${
active? 'bg-ink text-paper': 'border border-line text-ink/70'
}`}
>
{label}
</a>
)

return (
<div className="min-h-screen bg-paper text-ink font-body">
<div className="max-w-3xl mx-auto px-4 pb-16">
<header className="pt-8 pb-5">
<h1 className="font-display text-3xl font-bold tracking-wide">食材管理＆レシピ</h1>
<nav className="flex gap-2 mt-5">
{tab('献立', '#/', route.name === 'plan')}
{tab('レシピ', '#/recipes', route.name === 'recipes' || route.name === 'recipe')}
{tab('在庫', '#/inventory', route.name === 'inventory')}
</nav>
</header>
<main>
{route.name === 'plan' && <PlanView />}
{route.name === 'recipes' && <RecipeList />}
{route.name === 'recipe' && <RecipeDetail slug={route.slug} />}
{route.name === 'inventory' && <InventoryView />}
</main>
<footer className="mt-14 text-xs text-ink/40 space-y-2">
<p>レシピ・献立・在庫は YAML で管理され、GitHub Actions で自動公開されています。</p>
<p>
料理写真（Wikimedia Commons）:{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Acqua_Pazza_in_Ebisu.jpg">Acqua Pazza in Ebisu</a> by Syced（CC0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Nikujaga_by_kina3.jpg">Nikujaga</a> by kina3（CC BY 2.0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:%E9%B6%8F%E5%A4%A7%E6%A0%B9_(1872533767).jpg">鶏大根</a> by ketou-daisuki（CC BY-SA 2.0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Grilled_plated_salmon_fillet.jpg">Grilled plated salmon fillet</a> by DanaTentis（CC0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Pot-au-feu2.jpg">Pot-au-feu2</a> by Andre（CC BY-SA 3.0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Beef_curry_rice_003.jpg">Beef curry rice 003</a> by Ocdp（CC0） /{' '}
<a className="underline" href="https://commons.wikimedia.org/wiki/File:Hamburg_steak.jpg">Hamburg steak</a> by Hajime Nakano（CC BY 2.0）
</p>
</footer>
</div>
</div>
)
}
