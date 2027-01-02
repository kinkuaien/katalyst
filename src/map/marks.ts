import { routes } from '../data/routes'
import { sugars, type SugarStep } from '../data/sugars'
import { reaction } from '../domain/catalog'

// The same colour always has the same meaning. Selection is a separate mark.
export const ink = {
  base: '#20282e',
  key: '#af302d',
  flow: '#076b51',
  material: '#14668a',
  branch: '#006987',
  shared: '#73428b',
  signal: '#856000',
  quiet: '#4c5d66',
}
// Resolve interactive glyphs at paint time so the same study remains open
// while switching colours. Printed maps always use the literal inks above.
export const screenInk: Record<keyof typeof ink, string> = {
  base: 'var(--print-ink)',
  key: 'var(--print-key)',
  flow: 'var(--print-energy)',
  material: 'var(--print-blue)',
  branch: 'var(--print-branch)',
  shared: 'var(--print-shared)',
  signal: 'var(--print-gold)',
  quiet: 'var(--print-meta)',
}
const wirePalette = (ink: typeof screenInk) => ({
  base: ink.base,
  key: ink.key,
  signal: ink.signal,
  carrier: ink.shared,
  context: ink.material,
  quiet: ink.quiet,
})
export const pens = wirePalette(ink)
export const screenPens = wirePalette(screenInk)
export function regulation(code: string) {
  return reaction(code)
    .regulations.map(
      ({ sign, label }) =>
        (sign === 'up' ? '↑ ' : '⊣ ') + label.replace('高浓度 ', '高 ').replace('辅酶 A', 'CoA'),
    )
    .join('　')
}
// Key control points, independent of reversibility. Show feedback only where
// there is evidence for it in the lesson. E1 marks entry to a complex.
const controls = new Map<string, string>([
  ['己糖激酶', regulation('G01')],
  ['磷酸果糖激酶-1', regulation('G03')],
  ['丙酮酸激酶', regulation('G10')],
  ['丙酮酸脱氢酶 E1', '⊣ 高 ATP'],
  ['柠檬酸合酶', regulation('T01')],
  ['异柠檬酸脱氢酶', regulation('T03')],
  ['α-酮戊二酸脱氢酶 E1', regulation('T04')],
  ['丙酮酸羧化酶', '↑ 乙酰CoA'],
  ['葡萄糖-6-磷酸脱氢酶', '⊣ NADPH'],
  ['糖原磷酸化酶', ''],
  ['糖原合酶', ''],
  ['磷酸烯醇式丙酮酸羧激酶', ''],
  ['果糖-1,6-二磷酸酶-1', '⊣ AMP、F2,6BP'],
  ['葡萄糖-6-磷酸酶', ''],
  ['肉碱脂酰转移酶I', '⊣ 丙二酰CoA'],
  ['羟甲基戊二酰辅酶A合酶', ''],
  ['氨甲酰磷酸合成酶I', '↑ N-乙酰谷氨酸'],
  ['氨甲酰磷酸合成酶II', ''],
  ['谷氨酰胺磷酸核糖焦磷酸酰胺转移酶', '⊣ 终产物'],
  ['核糖核苷酸还原酶', '↑ ATP　⊣ dATP'],
])
export const controlPoint = (s: SugarStep) => controls.get(s.cat[0])
export const changeType = (flow: string) =>
  /ATP|GTP|UTP|CTP|NAD|FAD|还原当量|电子|质子梯度/.test(flow) ? 'energy' : 'substance'

type Route = (typeof routes)[number]
export type Connection = { route: Route; step: number; output: boolean }
const hubs = new Map<string, Connection[]>()
// Count distinct chemical neighbours, not appearances in the curriculum.
// The reverse route through a two-neighbour intermediate is not a branch.
const partners = new Map<string, Set<string>>()
const destinations = new Map<string, Set<string>>()
const ubiquitous = new Set([
  'co2',
  'water',
  'o2',
  'pi',
  'ppi',
  'atp',
  'adp',
  'h',
  'nad',
  'nadh',
  'fad',
  'fadh',
  'coa',
  'PPi',
  'Pi',
  'H₂O',
  'ATP',
  'ADP',
  'NAD⁺',
  'NADH',
  'CoA',
  'H⁺',
  'CO₂',
  'O₂',
  '焦磷酸',
  'bc',
  'h2o2',
  'hco3',
])
for (const route of routes) {
  if (route.chapter === '代谢整合') continue
  for (const [i, step] of sugars[route.key].steps.entries()) {
    for (const id of new Set([...step.inputs, ...step.outputs])) {
      if (ubiquitous.has(id)) continue
      const input = step.inputs.includes(id)
      const opposite = [...(input ? step.outputs : step.inputs)]
        .filter((k) => k !== id && !ubiquitous.has(k))
        .sort()
        .join('|')
      if (!opposite) continue
      const links = hubs.get(id) ?? []
      if (!links.some((c) => c.route === route)) links.push({ route, step: i, output: !input })
      hubs.set(id, links)
      for (const group of input ? [partners, destinations] : [partners]) {
        const set = group.get(id) ?? new Set<string>()
        group.set(id, set.add(opposite))
      }
    }
  }
}
export function poolMark(id: string, local = false) {
  const uses = destinations.get(id)?.size ?? 0
  const links = hubs.get(id) ?? []
  const joint = (partners.get(id)?.size ?? 0) > 2
  if (local || (uses > 1 && joint)) return 'branch'
  const terminal = links.some((c) => !c.step || c.step === c.route.steps.length - 1)
  return links.length > 1 && (joint || terminal) ? 'shared' : ''
}
export const connections = (id: string, key: string) =>
  hubs.get(id)?.filter((c) => c.route.key !== key) ?? []
