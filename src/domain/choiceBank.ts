import { molecule, productParts, type SugarStep } from '../data/sugars'
import type { StepDraft, SugarRound, Term } from './types'

export const choiceFields = ['enzyme', 'product', 'flow'] as const
export type ChoiceField = (typeof choiceFields)[number]
export const fieldIndex = { enzyme: 0, product: 1, flow: 4 } as const
export type Piece = {
  field: ChoiceField
  name: string
  short: string
  value: string
  search: string
}
export type WordList = Record<ChoiceField, Piece[]>
export function searchTerm(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[·\s‐‑–−-]/g, '')
}

function vocabulary() {
  const list: WordList = { enzyme: [], product: [], flow: [] }
  const seen = new Set<string>()
  function add(field: ChoiceField, name: string, alias: string, value: string, aliases: string[] = []) {
    const id = field + ':' + value
    if (seen.has(id)) return
    seen.add(id)
    const short = name === alias ? '' : alias
    const search = [name, short, value, ...aliases].map(searchTerm).join('|')
    list[field].push({ field, name, short, value, search })
  }
  function sorted() {
    for (const field of choiceFields)
      list[field].sort((a, b) =>
        (a.short || a.name).localeCompare(b.short || b.name, 'zh-CN', { numeric: true }),
      )
    return list
  }
  return { add, sorted }
}

// Both types of exercise use the same tiles. The original independent
// recall grader stores short names, while route exercises store the enzyme name.
export function sessionBank(enzymes: Term[], metabolites: Term[]) {
  const { add, sorted } = vocabulary()
  for (const term of enzymes) add('enzyme', term.zh, term.short, term.short, [term.en, ...term.aliases])
  for (const term of metabolites)
    add('product', term.zh, term.short, term.short, [term.en, ...term.aliases])
  return sorted()
}

// Build one stable vocabulary per route. Do not filter by current answer or
// list compounds in reaction order. An input can reappear later as a product.
export function choiceBank(steps: SugarStep[]): WordList {
  const { add, sorted } = vocabulary()
  for (const s of steps) {
    const [name, ...aliases] = s.cat
    const abbr = aliases.find((a) => /[A-Za-z]/.test(a) && !/[\u4e00-\u9fff]/.test(a)) ?? ''
    add('enzyme', name, abbr, name, aliases)
    for (const id of [...s.inputs, ...s.outputs]) {
      const m = molecule(id)
      add('product', m.zh, m.short, m.short, [m.en, ...m.aliases])
    }
    add('flow', s.flow, '', s.flow)
  }
  return sorted()
}

export function draftFor(round: SugarRound, step: number): StepDraft | undefined {
  return round.order[round.index] === step ? round : round.drafts?.[step]
}

// A repeated product can occupy one pool (e.g. two Pi). A branch may have
// distinct product pools. Keep the index when the second pool is filled first.
export function putPiece(answers: string[], piece: Piece, count: number, slots?: number[]) {
  const out = [...answers]
  const field = fieldIndex[piece.field]
  if (piece.field === 'product' && count > 1) {
    const items = productParts(answers[1]).slice(0, count)
    const indices = slots ?? Array.from({ length: count }, (_, i) => i)
    if (!indices.length || indices.some((i) => i >= count || i < 0)) return
    // When several identical products share a pool, each replacement must
    // reach a different incorrect entry. On the combined answer field,
    // repeated drops replace the old list from the left, one item at a time.
    const blank = indices.find((i) => !items[i])
    if (blank !== undefined) items[blank] = piece.value
    else if (slots) items[indices.find((i) => items[i] !== piece.value) ?? indices[0]] = piece.value
    else items.splice(0, count, ...items.slice(1), piece.value)
    out[1] = items.join(' + ')
  } else out[field] = piece.value
  if (out[field].length <= 140) return out
}
