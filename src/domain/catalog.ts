import raw from '../data/knowledge.json'
import { version } from '../../package.json'
import type { Knowledge, Pathway, Pair, Reaction, Scope, Step, Term, Language } from './types'

export const program = 'katalyst v' + version
export const data = raw as Knowledge
export const paths = Object.fromEntries(data.pathways.map((p) => [p.id, p]))
export const steps = Object.fromEntries(data.pathways.flatMap((p) => p.steps.map((s) => [s.code, s])))
export const enzymes = Object.fromEntries(data.enzymes.map((e) => [e.id, e]))
export const mets = Object.fromEntries(data.metabolites.map((m) => [m.id, m]))
export const prompts = Object.fromEntries(data.questions.map((q) => [q.id, q]))
const reactions = Object.fromEntries(data.reactions.map((r) => [r.id, r]))
export const reaction = (s: Step | string) => reactions[(typeof s === 'string' ? steps[s] : s).reaction]
export const enzyme = (s: Step | string) => enzymes[reaction(s).enzyme]
export const stepFor = (key: string) => steps[prompts[key]?.code ?? key.split(':')[0]]
export const amount = (s: Step, scope: Scope) => (scope === 'glucose' ? s.runs : 1)
export const termName = (m: Term, l: Language) => (l === 'en' ? m.en : m.zh)
export const arrow = (r: Reaction) => (r.reversible ? '⇌' : '→')
export const label = (key: string) =>
  (
    ({
      cost: '投入 ATP',
      yield: '生成 ATP',
      atp: '净 ATP',
      pyr: '丙酮酸',
      oaa: '草酰乙酸净变化',
      accoa: '乙酰辅酶 A',
      entry: '环外底物',
      fadh: 'FADH₂ 当量',
      direction: '反应方向',
      enzyme: '催化酶',
      products: '主产物',
      choice: '选择',
    }) as Record<string, string>
  )[key] ??
  mets[key]?.short ??
  key
export const signed = (x: number) => (x > 0 ? '+' + x : x < 0 ? '−' + Math.abs(x) : '0')
export const scopeTitle = (p: Pathway, scope: Scope) =>
  scope === 'glucose'
    ? p.anchor
      ? '每糖两轮'
      : '每分子葡萄糖'
    : p.anchor
      ? '仅一轮'
      : p.id === 'bridge'
        ? '每分子丙酮酸'
        : '单次反应'
export function equation(s: Step, scope: Scope, long = false, proton = false, lang: Language = 'bi') {
  const r = reaction(s)
  const fmt = (ps: Pair[]) =>
    ps
      .filter(([m]) => proton || m !== 'h')
      .map(([m, n]) => {
        const count = amount(s, scope) * n,
          term = mets[m]
        return (count > 1 ? count + ' ' : '') + (long && term.carbon ? termName(term, lang) : term.short)
      })
      .join(' + ')
  return [fmt(r.reactants), arrow(r), fmt(r.products)]
}
export type Totals = Record<string, number>
export function balance(seq: Step[], scope: Scope): Totals {
  const total: Totals = { cost: 0, yield: 0 }
  for (const s of seq) {
    const r = reaction(s)
    for (const [pairs, sign] of [
      [r.reactants, -1],
      [r.products, 1],
    ] as const) {
      for (const [key, n] of pairs) {
        const v = n * amount(s, scope)
        // QH₂ and the textbook FADH₂ equivalent are alternative labels for one transfer.
        const entry = r.equivalent?.from === key ? r.equivalent.as : key
        total[entry] = (total[entry] ?? 0) + v * sign
        if (key === 'atp') total[sign > 0 ? 'yield' : 'cost'] += v
      }
    }
  }
  return total
}
export function tally(p: Pathway, end = p.steps.length, scope: Scope = 'glucose') {
  return balance(p.steps.slice(0, end), scope)
}
export function reference(r: Reaction) {
  return '第 ' + r.lecture + ' 讲第 ' + r.pages + ' 页'
}
export function adjacent(p: Pathway, code: string, increment: number) {
  const i = p.steps.findIndex((s) => s.code === code)
  return p.steps[(i + increment + p.steps.length) % p.steps.length].code
}
export function stepTitle(key: string) {
  if (key === 'sum') return '收支核对'
  if (prompts[key])
    return (
      prompts[key].code +
      ' · ' +
      {
        carbon: '碳追踪',
        regulation: '调控',
        cofactor: '辅因子',
        direction: '方向',
        location: '区室',
        concept: '反应',
      }[prompts[key].kind]
    )
  return '第 ' + Number(stepFor(key).code.slice(1)) + ' 步'
}
