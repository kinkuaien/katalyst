import { correctFields, markStep } from './courseStudy'
import { draftFor } from './choiceBank'
import { checkProducts, sugars } from '../data/sugars'
import type { Memory, SugarRound, MapDrill, StepDraft } from './types'

export const startRound = (order: number[]): SugarRound => ({
  order,
  drafts: {},
  ledger: [],
  submitted: false,
  index: 0,
  missed: [],
  answers: ['', '', '', '', ''],
  checked: false,
  hint: 0,
  assisted: false,
})
// The two-field round belongs to the entire route, even if resumed from
// a different step or the other map. Short drills still belong to one origin.
export const drillKey = (name: string, kind: MapDrill, origin: number) =>
  name + '#' + kind + '#' + (kind === 'pair' ? 0 : origin)
export function savedRound(m: Memory, name: string, kind?: MapDrill, origin = 0) {
  return kind ? m.mapDrills?.[drillKey(name, kind, origin)] : m.sugarRounds?.[name]
}
export function drillOrder(length: number, kind: MapDrill, origin: number) {
  if (kind === 'pair') return Array.from({ length }, (_, i) => (i + origin) % length)
  if (kind !== 'gap') return [origin]
  const first = Math.min(origin, length - 3)
  return [first, first + 1, first + 2]
}
export function chooseQuestion(round: SugarRound, target: number) {
  const { order, index, answers, checked, checkedFields, hint, placedProducts, ...rest } = round
  const at = order.indexOf(target)
  if (at <= index) return round
  const drafts = {
    ...round.drafts,
    [order[index]]: {
      answers,
      checked,
      ...(checkedFields ? { checkedFields } : {}),
      hint,
      assisted: round.assisted,
      ...(placedProducts ? { placedProducts } : {}),
    },
  }
  const next = drafts[target] ?? startRound(order)
  delete drafts[target]
  const nextOrder = [...order]
  nextOrder.splice(at, 1)
  nextOrder.splice(index, 0, target)
  return {
    ...rest,
    index,
    order: nextOrder,
    drafts,
    ...(next.placedProducts ? { placedProducts: true } : {}),
    answers: next.answers,
    checked: next.checked,
    ...(next.checkedFields ? { checkedFields: next.checkedFields } : {}),
    hint: next.hint,
    assisted: next.assisted,
  }
}
export function nextQuestion(round: SugarRound) {
  const { order, index, missed } = round
  const drafts = { ...round.drafts }
  const next = drafts[order[index + 1]]
  delete drafts[order[index + 1]]
  return { ...startRound(order), ...next, index: index + 1, missed, drafts }
}
export function mapRound(m: Memory, name: string, length: number, origin: number, kind?: MapDrill) {
  const existing = savedRound(m, name, kind, origin)
  if (existing) return existing
  if (kind) return startRound(drillOrder(length, kind, origin))
  return startRound([origin, ...Array.from({ length }, (_, i) => i).filter((i) => i !== origin)])
}
export function recordRound(d: Memory, name: string, round: SugarRound, kind?: MapDrill, origin?: number) {
  const pos = d.study
  // IndexedDB stores undefined keys, but native storage and backups omit them.
  if (round.checkedFields === undefined && 'checkedFields' in round) {
    round = { ...round }
    delete round.checkedFields
  }
  if (kind) {
    const start = origin ?? (pos?.key === name ? pos.step : undefined)
    if (start === undefined) throw Error('缺少专项练习起点')
    const drills = (d.mapDrills ??= {})
    drills[drillKey(name, kind, start)] = round
  } else {
    const rounds = (d.sugarRounds ??= {})
    rounds[name] = round
  }
  if (!kind || kind === 'pair') {
    for (const cursor of [pos, d.network]) {
      if (cursor?.key === name && cursor.mode === 'practice' && cursor.drill === kind) {
        const next = round.order[round.index] ?? round.order.at(-1)!
        if (d.network && cursor === d.network && !d.network.open && cursor.step !== next)
          delete d.network.view
        cursor.step = next
      }
    }
  }
}
// Keep a bookmark only, never duplicate the answer data from mapDrills.
export function focusNetwork(d: Memory, key: string, step: number) {
  const n = d.network!
  if (n.key !== key && n.mode === 'practice') {
    if (n.drill) (n.drills ??= {})[n.key] = { step: n.step, kind: n.drill }
    else if (n.drills) delete n.drills[n.key]
    const saved = n.drills?.[key]
    if (saved) {
      n.drill = saved.kind
      step = saved.step
    } else delete n.drill
  }
  n.key = key
  n.step = step
}
export function markRevealed(
  d: Memory,
  { key, drill, step }: { key: string; drill?: MapDrill; step: number },
) {
  const round = savedRound(d, key, drill, step)
  if (round && round.index < round.order.length) {
    round.assisted = true
    round.missed = [...new Set([...round.missed, ...round.order.slice(round.index)])]
  }
}
export function gradeRound(d: Memory, name: string, n: number, score: boolean, kind?: MapDrill) {
  // Successful recall of just the enzyme must not postpone full-step review.
  if (!score || !kind || kind === 'gap') markStep(d, name, n, score)
}
export function testField(kind: MapDrill | undefined, k: number) {
  if (kind === 'pair') return k === 0 || k === 1
  return !kind || kind === 'gap' || (kind === 'enzyme' ? k === 0 : k === 1)
}
export const wasChecked = (draft: StepDraft, k: number) =>
  draft.checked || !!draft.checkedFields?.includes(k)

export function withAnswer(round: SugarRound, k: number, answers: string[], kind?: MapDrill) {
  const checkedFields = round.answers.flatMap((_, i) =>
    i !== k && testField(kind, i) && wasChecked(round, i) ? [i] : [],
  )
  return {
    ...round,
    answers,
    checked: false,
    checkedFields: checkedFields.length ? checkedFields : undefined,
  }
}

// Both maps derive marks from the checked draft, never from the missed-step
// history. That history also includes corrected answers and requests for help.
export function stepFeedback(name: string, round: SugarRound, i: number, kind?: MapDrill) {
  const pending = round.order.indexOf(i) >= round.index
  const q = pending ? draftFor(round, i) : undefined
  const marks =
    q && (q.checked || q.checkedFields?.length) && q.hint !== 2
      ? correctFields(name, i, q.answers, q.placedProducts)
      : []
  const hidden = Array.from(
    { length: 5 },
    (_, k) => pending && testField(kind, k) && q?.hint !== 2 && !(q && wasChecked(q, k) && marks[k]),
  )
  const wrong = hidden.map((blank, k) => !!(blank && q && wasChecked(q, k)))
  const products =
    wrong[1] && q ? checkProducts(sugars[name].steps[i], q.answers[1], q.placedProducts) : undefined
  return { hidden, wrong, products, enzyme: wrong[0] ? q?.answers[0].trim() : undefined }
}
