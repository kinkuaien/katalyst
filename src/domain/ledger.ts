import { paths, balance } from './catalog'
import type { Scope } from './types'

export const metrics = ['atp', 'nadh', 'fadh', 'gtp', 'co2']
export const ranges = [
  {
    id: 'gly',
    title: '糖酵解',
    ids: ['glycolysis'],
    scope: 'glucose',
    detail: '1 分子葡萄糖 · 截至 2 分子丙酮酸，投入 2 ATP，生成 4 ATP。',
  },
  {
    id: 'bridge',
    title: '单次连接',
    ids: ['bridge'],
    scope: 'unit',
    detail: '1 分子丙酮酸 · 只计算一次氧化脱羧，生成 1 分子乙酰辅酶 A。',
  },
  {
    id: 'once',
    title: '一轮 TCA',
    ids: ['tca'],
    scope: 'unit',
    detail: '1 分子乙酰辅酶 A · 草酰乙酸再生，净变化为零。',
  },
  {
    id: 'twice',
    title: '两轮 TCA',
    ids: ['tca'],
    scope: 'glucose',
    detail: '2 分子乙酰辅酶 A · 只计算循环本身的两轮反应。',
  },
  {
    id: 'coupled',
    title: '连接 + 两轮',
    ids: ['bridge', 'tca'],
    scope: 'glucose',
    detail: '从 2 分子丙酮酸开始 · 线粒体内共两次连接反应和两轮循环。',
  },
  {
    id: 'all',
    title: '葡萄糖全程',
    ids: ['glycolysis', 'bridge', 'tca'],
    scope: 'glucose',
    detail: '1 分子葡萄糖 · 胞质贡献 2 NADH，线粒体贡献 8 NADH。',
  },
] satisfies { id: string; title: string; ids: string[]; scope: Scope; detail: string }[]
export function ledger(id: string) {
  const choice = ranges.find((x) => x.id === id)!
  return balance(
    choice.ids.flatMap((k) => paths[k].steps),
    choice.scope,
  )
}
