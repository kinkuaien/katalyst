import {
  data,
  enzyme,
  label,
  mets,
  paths,
  prompts,
  reaction,
  stepFor,
  tally,
  balance,
  amount,
} from './catalog'
import type { CardState, Category, Draft, Field, Session, Term } from './types'

const aliases = (terms: Term[]) =>
  new Map(terms.flatMap((t) => [t.zh, t.en, t.short, ...t.aliases].map((x) => [clean(x), t.id] as const)))
export function clean(s: string) {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/alpha/g, 'α')
    .replace(/[\s‐–—‑−\-_,，、·\.()（）]/gu, '')
    .trim()
}
const enzymeIndex = aliases(data.enzymes)
const metaboliteIndex = aliases(data.metabolites)
const ambiguous: Record<string, string[]> = {
  pdh: ['PDHc', 'E1'],
  丙酮酸脱氢酶: ['丙酮酸脱氢酶复合体', 'E1'],
  pfk: ['PFK-1', 'PFK-2'],
  phosphofructokinase: ['PFK-1', 'PFK-2'],
  磷酸果糖激酶: ['PFK-1', 'PFK-2'],
  fbp: ['F1,6BP', 'F2,6BP'],
  果糖二磷酸: ['F1,6BP', 'F2,6BP'],
  pg: ['2-PG', '3-PG'],
  磷酸甘油酸: ['2-PG', '3-PG'],
}

export function fields(s: Session, key: string): Field[] {
  if (key === 'sum') return paths[s.path].totals
  if (prompts[key]) return ['choice']
  if (key.includes(':')) return [key.split(':')[1]]
  if (s.mode === 'single') return [s.singleTarget ?? 'enzyme']
  return [
    ...(paths[s.path].anchor && stepFor(key).inputs.includes(paths[s.path].start) ? ['entry'] : []),
    ...(s.path === 'glycolysis' && stepFor(key).outputs.includes(paths[s.path].end) ? [] : ['products']),
    'enzyme',
    'direction',
    ...paths[s.path].counts,
  ]
}
export function category(field: Field, key: string): Category {
  if (prompts[key])
    return (
      {
        regulation: '调控',
        direction: '方向',
        location: '区室',
        carbon: '碳追踪',
        cofactor: '辅酶',
        concept: '反应',
      } as const
    )[prompts[key].kind]
  return field === 'enzyme'
    ? '酶'
    : field === 'products' || field === 'entry'
      ? '名称'
      : field === 'direction'
        ? '方向'
        : '计量'
}
export function concept(s: Session, key: string, field: string) {
  if (key === 'sum') return s.path + '.sum.' + field
  if (prompts[key]) return key
  const step = stepFor(key)
  if (field === 'entry') return 'met.' + paths[s.path].start + '.name'
  if (field === 'products' && step.outputs.length === 1) return 'met.' + step.outputs[0] + '.name'
  return step.reaction + '.' + field
}
export function solution(s: Session, key: string, field: Field) {
  if (key === 'sum')
    return String(
      tally(paths[s.path], paths[s.path].steps.length, s.path === 'glycolysis' ? 'glucose' : s.scope)[
        field
      ] ?? 0,
    )
  if (prompts[key]) return prompts[key].correct
  const step = stepFor(key)
  if (field === 'entry') return mets[paths[s.path].start].short
  if (field === 'products') return step.outputs.map((m) => mets[m].short).join(' + ')
  if (field === 'enzyme') return enzyme(step).short
  if (field === 'direction') return reaction(step).reversible ? '⇌' : '→'
  return String(balance([step], s.scope)[field] ?? 0)
}
export function pendingErrors(card?: CardState) {
  return card?.wrong.filter((field) => card.tried?.[field] === card.draft[field]) ?? []
}

// Plain text accepts any permutation. A branch drop can require a fixed
// position. Reserve all the matches first so a typo never paints a correct
// sibling red or consumes the second copy of a repeated product.
export function matchSlots(
  expected: string[],
  parts: string[],
  matches: (id: string, index: number) => boolean,
  placed = false,
) {
  const unused = new Set(parts.keys())
  const slots = expected.map((id, at) => {
    const i = parts.findIndex((_, j) => unused.has(j) && (!placed || j === at) && matches(id, j))
    if (i >= 0) unused.delete(i)
    return { correct: i >= 0, value: parts[i] ?? '' }
  })
  const rest = [...unused]
  for (const slot of slots) if (!slot.correct) slot.value = parts[rest.shift() ?? -1] ?? ''
  return { slots, extra: rest.length, correct: !rest.length && slots.every((v) => v.correct) }
}
function parseProducts(value: string, s: Session, key: string) {
  const step = stepFor(key)
  const items = value.split(/[+&、;；/和与]/u)
  return items.map((item) => {
    let badCount = false
    let id = metaboliteIndex.get(clean(item))
    if (!id) {
      const match = item.trim().match(/^(\d+)\s*(?:[x×*]|份|分子|个)?\s*(.+)$/i)
      if (match) {
        id = metaboliteIndex.get(clean(match[2]))
        if (id && Number(match[1]) !== amount(step, s.scope)) badCount = true
      }
    }
    return { id: id ?? clean(item), value: item.trim(), badCount }
  })
}
export function sessionProducts(s: Session, key: string, field: 'products' | 'entry') {
  const draft = s.cards[key].draft[field] ?? ''
  const items = parseProducts(draft.normalize('NFKC').trim(), s, key)
  const ids = field === 'entry' ? [paths[s.path].start] : stepFor(key).outputs
  return matchSlots(
    ids,
    items.map((x) => x.value),
    (id, i) => items[i].id === id && !items[i].badCount,
  )
}

type Mark = {
  correct: boolean
  normalized: string
  category: Category
  missing?: boolean
  choices?: string[]
}
export function grade(s: Session, key: string, field: Field, input: string): Mark {
  const value = input.normalize('NFKC').trim()
  const result: Mark = { correct: false, normalized: value, category: category(field, key) }
  if (!value) return { ...result, missing: true }
  const expected = solution(s, key, field)
  if (prompts[key] || field === 'direction')
    return { ...result, correct: value === expected.normalize('NFKC') }
  if (field === 'products' || field === 'enzyme' || field === 'entry') {
    const raw = clean(value)
    if (Object.hasOwn(ambiguous, raw)) return { ...result, choices: ambiguous[raw] }
    const step = stepFor(key)
    if (field === 'enzyme') {
      const normalized = enzymeIndex.get(raw) ?? raw
      return { ...result, correct: normalized === reaction(step).enzyme, normalized }
    }
    const products = parseProducts(value, s, key)
    const badCount = products.some((x) => x.badCount)
    const normalized = products
      .map((p) => p.id)
      .sort()
      .join('+')
    const names =
      normalized === (field === 'entry' ? paths[s.path].start : step.outputs.slice().sort().join('+'))
    return {
      ...result,
      correct: names && !badCount,
      normalized,
      category: names && badCount ? '计量' : '名称',
    }
  }
  const normalized = value.replace(/−/g, '-').replace(/\s/g, '')
  const correct = /^[+-]?\d+$/.test(normalized) && Number(normalized) === Number(expected)
  return { ...result, normalized, correct }
}
export function verify(s: Session, key: string, draft: Draft) {
  const marks = Object.fromEntries(
    fields(s, key).map((field) => [field, grade(s, key, field, draft[field] ?? '')]),
  )
  const unready = Object.entries(marks).find(([, m]) => m.choices || m.missing)
  return { marks, unready, wrong: Object.keys(marks).filter((k) => !marks[k].correct) }
}

export function variantQuestion(s: Session, key: string) {
  if (prompts[key]) return prompts[key].question
  if (key === 'sum') return '从起点到终点，整条通路的收支是多少？'
  const r = reaction(stepFor(key))
  const field = fields(s, key)[0]
  if (field === 'entry') return '哪种物质将二碳乙酰基带入循环？'
  if (field === 'enzyme') return r.recall
  if (field === 'products') return '补出“' + r.action + '”生成的主链物质。'
  if (field === 'direction') return '在人体内，“' + r.action + '”的反应方向怎样？'
  return '回忆“' + r.action + '”。这一步的 ' + label(field) + ' 怎样变化？'
}
