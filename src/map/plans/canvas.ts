import { pointKey } from './plan'
import type { Blueprint, Line, Point } from './plan'

type Arc = { from: number; to: number; kind: Line['kind'] }
// The draggable canvas collapses a reactant–reaction–product unit to a single
// item. Trace each pool occurrence separately, notably across membranes and at
// the cycle anchor. Never infer flow merely because two step numbers follow.
export function canvasLayout(plan: Blueprint) {
  const { gates, pools, lines } = plan
  const arcs: Arc[] = []
  const connect = (from: number, to: number, kind: Arc['kind']) => {
    if (from === to || arcs.some((a) => a.from === from && a.to === to)) return
    arcs.push({ from, to, kind })
  }
  for (const p of pools)
    for (const from of p.madeBy) for (const to of p.usedBy) connect(from, to, 'material')
  function ends(point: Point, source: boolean) {
    const match = (o: { at: Point }) => pointKey(o.at) === pointKey(point)
    const gate = gates.findIndex(match)
    if (gate >= 0) return [gate]
    const { madeBy, usedBy } = pools.find(match)!
    return (source && madeBy.length) || !usedBy.length ? madeBy : usedBy
  }
  for (const { points, kind, reading } of lines) {
    if (kind === 'material' || reading) continue
    for (const from of ends(points[0], true))
      for (const to of ends(points.at(-1)!, false)) connect(from, to, kind)
  }
  // Keep lanes and turns on the original axes. Expand a crowded interval
  // just enough for the larger reaction cards without scaling the whole map.
  const base = gates.map(({ at: [x, y] }): Point => [Math.round(x * 330), Math.round(y * 230)])
  const space = [286, 222]
  function axis(k: 0 | 1) {
    const values = [...new Set(base.map((p) => p[k]))].sort((a, b) => a - b)
    const out = new Map<number, number>()
    for (const [i, v] of values.entries()) {
      const prev = values[i - 1]
      let pos = i ? out.get(prev)! + v - prev : 0
      for (const p of base.filter((p) => p[k] === v)) {
        for (const q of base) {
          if (q[k] >= v) continue
          const dx = Math.abs(q[0] - p[0]) / space[0],
            dy = Math.abs(q[1] - p[1]) / space[1]
          if ((dx > dy ? 0 : 1) === k) pos = Math.max(pos, out.get(q[k])! + space[k])
        }
      }
      out.set(v, pos)
    }
    return out
  }
  const x = axis(0),
    y = axis(1)
  const positions = base.map((p) => ({ x: x.get(p[0])!, y: y.get(p[1])! }))
  return { arcs, positions }
}
