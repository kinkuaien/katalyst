import { correctFields, markStep } from './courseStudy'
import type { Memory, SugarRound, MapDrill } from './types'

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
export const drillKey = (name: string, kind: MapDrill, origin: number) => name + '#' + kind + '#' + origin
export function drillOrder(length: number, kind: MapDrill, origin: number) {
  if (kind !== 'gap') return [origin]
  const first = Math.min(origin, length - 3)
  return [first, first + 1, first + 2]
}
export function chooseQuestion(round: SugarRound, target: number) {
  const { order, index, answers, checked, hint, placedProducts, ...rest } = round
  const at = order.indexOf(target)
  if (at <= index) return round
  const drafts = {
    ...round.drafts,
    [order[index]]: {
      answers,
      checked,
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
  if (kind) {
    return m.mapDrills?.[drillKey(name, kind, origin)] ?? startRound(drillOrder(length, kind, origin))
  }
  // An existing order may contain just the questions missed on a previous pass.
  // Never replace that order with the currently selected map step.
  const existing = m.sugarRounds?.[name]
  if (existing) return existing
  return startRound([origin, ...Array.from({ length }, (_, i) => i).filter((i) => i !== origin)])
}
export function recordRound(d: Memory, name: string, round: SugarRound, kind?: MapDrill, origin?: number) {
  const pos = d.study
  if (kind) {
    const start = origin ?? (pos?.key === name ? pos.step : undefined)
    if (start === undefined) throw Error('缺少专项练习起点')
    const drills = (d.mapDrills ??= {})
    drills[drillKey(name, kind, start)] = round
  } else {
    const rounds = (d.sugarRounds ??= {})
    rounds[name] = round
    for (const cursor of [pos, d.network]) {
      if (cursor?.key === name && cursor.mode === 'practice' && !cursor.drill) {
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
  const round = drill ? d.mapDrills?.[drillKey(key, drill, step)] : d.sugarRounds?.[key]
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
  return !kind || kind === 'gap' || (kind === 'enzyme' ? k === 0 : k === 1)
}
export function hiddenFields(name: string, round: SugarRound, i: number, kind?: MapDrill) {
  const at = round.order.indexOf(i)
  const q = at === round.index ? round : round.drafts?.[i]
  const checked = q?.checked ? correctFields(name, i, q.answers, q.placedProducts) : []
  return Array.from(
    { length: 5 },
    (_, k) => at >= round.index && testField(kind, k) && q?.hint !== 2 && !checked[k],
  )
}
