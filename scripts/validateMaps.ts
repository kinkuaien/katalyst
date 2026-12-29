import { routes } from '../src/data/routes'
import { sugars } from '../src/data/sugars'
import { designs, planFor } from '../src/map/plans'
import { arrange, crosses, overlap } from '../src/map/plans/geometry'
import type { Point } from '../src/map/plans/plan'

function intersects(p: Point[], q: Point[]) {
  const side = (a: Point, b: Point, t: Point) =>
    (b[0] - a[0]) * (t[1] - a[1]) - (b[1] - a[1]) * (t[0] - a[0])
  for (let i = 1; i < p.length; i++)
    for (let j = 1; j < q.length; j++) {
      const a = p[i - 1],
        b = p[i],
        c = q[j - 1],
        d = q[j]
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true
    }
  return false
}

export function validateMaps(errors: string[]) {
  const mapped = routes.filter((r) => !r.full)
  const layouts = new Set<string>()
  for (const name of Object.keys(designs))
    if (!mapped.some((r) => r.name === name)) errors.push('未使用的地图 ' + name)
  for (const r of mapped) {
    const g = arrange(planFor(r))
    const check = (pass: unknown, detail: string) => {
      if (!pass) errors.push(r.name + ' · ' + detail)
    }
    const key = JSON.stringify([g.gates.map((gate) => gate.at), g.pools.map((p) => p.at)])
    check(!layouts.has(key), '与其他通路完全重用布局')
    layouts.add(key)
    const objects = [...g.pools, ...g.gates]
    const boxes = objects.map((o) => o.box)
    const connected = new Set([boxes[0]])
    // Signal edges may connect two reaction gates. They never replace a
    // substrate wire, nor do they generate extra graded steps.
    for (let size = 0; size !== connected.size;) {
      size = connected.size
      for (const { from, to } of g.lines)
        if (connected.has(from) || connected.has(to)) connected.add(from).add(to)
    }
    check(connected.size === boxes.length, '有未连接的支路')
    for (const pool of g.pools)
      if (pool.anchor) check(pool.usedBy.length && pool.madeBy.length, pool.id + ' 缺少再生反应')
    g.gates.forEach((gate, i) => {
      const step = sugars[r.key].steps[i]
      for (const side of ['inputs', 'outputs'] as const) {
        const input = side === 'inputs'
        const indices = gate[side]
        check(indices.length === step[side].length, '步骤 ' + (i + 1) + ' 缺少端口')
        indices.forEach((pool, j) => {
          const p = g.pools[pool]
          const port = (input ? -1 : 1) * (indices.indexOf(pool) + 1)
          check(
            p.id === step[side][j] &&
              g.lines.some(
                (l) =>
                  l.step === i &&
                  l.port === port &&
                  l.from === (input ? p.box : gate.box) &&
                  l.to === (input ? gate.box : p.box),
              ),
            '步骤 ' + (i + 1) + ' 连接错误 ' + port,
          )
        })
      }
    })
    for (const caption of [...g.labels, ...g.zones.map((z) => z.tag)]) {
      if (!caption) errors.push(r.name + ' 没有放下全部标签')
      else boxes.push(caption)
    }
    for (const [i, box] of boxes.entries()) {
      check(!boxes.slice(i + 1).some((q) => overlap(q, box, 5)), '位置重叠 ' + i)
      check(
        !g.lines.some((l) => l.from !== box && l.to !== box && crosses(l.points, box, 4)),
        '连线穿过节点或标签 ' + i,
      )
    }
    for (const [i, l] of g.lines.entries()) {
      check(
        !g.lines
          .slice(i + 1)
          .some(
            (q) =>
              q.from !== l.from &&
              q.to !== l.to &&
              q.from !== l.to &&
              q.to !== l.from &&
              intersects(q.points, l.points),
          ),
        '无关联的连线交叉 ' + i,
      )
    }
  }
  return (
    mapped.length + ' 张专用地图 · ' + mapped.reduce((sum, r) => sum + r.steps.length, 0) + ' 个学习步骤'
  )
}
