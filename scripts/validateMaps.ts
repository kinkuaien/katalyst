import { canvasLayout } from '../src/map/plans/canvas'
import { atlas, atlasMax, detailScale, siteFor } from '../src/map/networkLayout'
import { pageSize } from '../src/map/network'
import { controlPoint } from '../src/map/marks'
import { routes } from '../src/data/routes'
import { sugars } from '../src/data/sugars'
import { designs, planFor } from '../src/map/plans'
import { crosses, overlap } from '../src/map/plans/geometry'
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
  const mapped = routes
  const layouts = new Set<string>()
  for (const name of Object.keys(designs))
    if (!mapped.some((r) => r.name === name)) errors.push('未使用的地图 ' + name)
  for (const r of mapped) {
    const plan = planFor(r)
    const site = siteFor(r.key)
    const g = site.map
    const check = (pass: unknown, detail: string) => {
      if (!pass) errors.push(r.name + ' · ' + detail)
    }
    const { left, right, top, bottom, x, y, link, scale } = site
    check(0 <= left && right <= pageSize.width && 0 <= top && bottom <= pageSize.height, '超出总图范围')
    check(left <= link.x && link.x <= right && top <= link.y && link.y <= bottom, '总图入口与详图错位')
    check(scale * atlasMax >= Math.max(1.5, detailScale), '总图不能放大到可读尺寸')
    check(
      x + g.x1 * scale >= left &&
        x + g.width * scale <= right &&
        y + g.y1 * scale >= top + 18 &&
        y + g.height * scale <= bottom,
      '总图未给标题或详图留足空间',
    )
    for (const q of atlas().slice(site.id + 1)) {
      check(
        q.left >= right || q.right <= left || q.top >= bottom || q.bottom <= top,
        '总图布局与' + q.route.name + '重叠',
      )
    }
    const key = JSON.stringify([g.gates.map((gate) => gate.at), g.pools.map((p) => p.at)])
    check(!layouts.has(key), '与其他通路完全重用布局')
    layouts.add(key)
    const { arcs, positions } = canvasLayout(plan)
    const linked = new Set([0])
    for (let n = 0; n !== linked.size;) {
      n = linked.size
      for (const { from, to } of arcs)
        if (linked.has(from) || linked.has(to)) {
          linked.add(from)
          linked.add(to)
        }
    }
    check(linked.size === g.steps.length, '自由画布连接不完整')
    for (const [i, pos] of positions.entries()) {
      check(
        !positions.slice(i + 1).some((p) => Math.abs(pos.x - p.x) < 280 && Math.abs(pos.y - p.y) < 215),
        '画布位置重叠 ' + i,
      )
    }
    const objects = [...g.pools, ...g.gates, ...g.repeats, ...g.continuations]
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
    boxes.push(...g.summaries.map((s) => s.box))
    for (const pool of g.pools) {
      if (pool.copyOf === undefined) continue
      const original = g.pools[pool.copyOf]
      const step = pool.madeBy[0]
      check(
        original.id === pool.id &&
          original.madeBy.includes(step) &&
          pool.usedBy.length &&
          g.repeats.filter((r) => r.step === step).length + 1 === g.steps[step].runs,
        '分份与计量不符 ' + pool.id,
      )
    }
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
    for (const [i, note] of g.notes.entries()) {
      if (note) boxes.push(note.box)
      else check(!controlPoint(g.steps[i]), '调控标注未放下 ' + (i + 1))
    }
    for (const { id, key, step, box, pool, end } of g.outlets) {
      const target = sugars[key]?.steps[step]
      check(
        key !== r.key && target && [...target.inputs, ...target.outputs].includes(id),
        '关联入口错误 ' + id,
      )
      check(box.x - box.w / 2 >= g.x1 && box.x + box.w / 2 <= g.width, '关联入口超出图面 ' + id)
      const path: Point[] = [
        [pool.x, pool.y],
        [end, pool.y],
      ]
      check(!boxes.some((b) => b !== pool && crosses(path, b, 3)), '关联入口遮挡文字 ' + id)
      check(!g.lines.some((l) => intersects(path, l.points)), '关联入口穿过反应线 ' + id)
      boxes.push(box)
    }
    for (const { outline } of g.compartments) {
      check(!boxes.some((b) => crosses(outline, b, 4)), '区室边界遮挡文字或题位')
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
