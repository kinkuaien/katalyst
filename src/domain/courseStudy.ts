import type { Memory } from './types'
import { matches, sugars, totals, molecule } from '../data/sugars'
import { dateKey, nextDay, examDays } from './session'
export type Paper = {
  name: string
  order: number[]
  index: number
  answers: string[][]
  end: number
  finished?: number
}
export type Recall = {
  name: string
  step: number
  due: number
  at: number
  streak: number
  attempts: number
}
export const keyFor = (name: string, i: number) => name + '#' + i
export function markStep(m: Memory, name: string, i: number, ok: boolean, now = Date.now()) {
  const key = keyFor(name, i)
  const cards = (m.recall ??= {})
  const prev = cards[key]
  const streak = ok
    ? Math.min(5, (prev?.streak ?? 0) + Number(!prev || dateKey(prev.at) !== dateKey(now) || !prev.streak))
    : 0
  cards[key] = {
    name,
    step: i,
    at: now,
    streak,
    attempts: (prev?.attempts ?? 0) + 1,
    due: ok ? nextDay(now, [1, 1, 3, 7, 14, 30][streak]) : now,
  }
}
export function cardsFor(m: Memory, now = Date.now()) {
  const finalDay = m.examPlan && examDays(m.exam, now) === 1
  return Object.values(m.recall ?? {})
    .sort((a, b) => a.due - b.due)
    .filter((c) => c.due <= now || (finalDay && dateKey(c.at) < dateKey(now)))
}
export function paper(name: string, order: number[], end = 0): Paper {
  return {
    name,
    order,
    end,
    index: 0,
    answers: order.map((i) => Array(i === sugars[name].steps.length ? totals[name].length : 5).fill('')),
  }
}
export function solutions(name: string, i: number) {
  const s = sugars[name].steps[i]
  return s
    ? [
        s.cat[0],
        s.outputs.map((id) => molecule(id).short).join(' + '),
        s.rev ? '⇌' : '→',
        String(s.runs),
        s.flow,
      ]
    : totals[name].map((x) => String(x[1]))
}

export function correctFields(name: string, i: number, a: string[], placedProducts = false) {
  const s = sugars[name].steps[i]
  return s
    ? [...matches(s, a, placedProducts), s.flow === a[4]]
    : totals[name].map((x, j) => String(x[1]) === a[j])
}
export function finish(m: Memory, now = Date.now()) {
  const p = m.paper
  if (!p || p.finished) return
  p.finished = p.end ? Math.min(now, p.end) : now
  let score = 0
  p.order.forEach((i, j) => {
    const ok = correctFields(p.name, i, p.answers[j]).every(Boolean)
    if (ok) score++
    markStep(m, p.name, i, ok, p.finished)
  })
  m.results = [
    ...(m.results ?? []),
    { name: p.name, score, total: p.order.length, at: p.finished, exam: !!p.end },
  ].slice(-100)
}
