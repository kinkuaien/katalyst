import { dx, dy, gateSize, poolHeight, poolWidth, type Point, type Blueprint } from './plan'

// All coordinates (including labels) are computed before any display or
// masking decisions. The map stays still when a question is answered.
export type Box = { x: number; y: number; w: number; h: number }
const rect = ([x, y]: Point, w: number, h: number): Box => ({ x, y, w, h })
const pointKey = ([x, y]: Point) => Math.round(x * 100) + ',' + Math.round(y * 100)
export function overlap(a: Box, b: Box, pad = 0) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad
}
export function crosses(line: Point[], box: Box, pad = 0) {
  const { x, y, w, h } = box
  // Slab intersection works for horizontal, vertical and oblique segments.
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = line[i]
    let start = 0,
      end = 1
    function within(a: number, b: number, c: number, r: number) {
      if (a === b) return Math.abs(a - c) <= r
      const t1 = (c - r - a) / (b - a),
        t2 = (c + r - a) / (b - a)
      start = Math.max(start, Math.min(t1, t2))
      end = Math.min(end, Math.max(t1, t2))
      return start <= end
    }
    if (within(ax, bx, x, w / 2 + pad) && within(ay, by, y, h / 2 + pad)) return true
  }
  return false
}
function cut(a: Point, b: Point, box: Box): Point {
  const u = b[0] - a[0],
    v = b[1] - a[1]
  const scale =
    box.w === gateSize
      ? Math.hypot(u, v) / (gateSize / 2 + 3)
      : Math.max(Math.abs(u) / (box.w / 2 + 4), Math.abs(v) / (box.h / 2 + 4))
  if (scale < 1) throw Error('连接段过短 ' + a + ' → ' + b)
  return [a[0] + u / scale, a[1] + v / scale]
}
function rounded(points: Point[]) {
  const coord = ([x, y]: Point) => x.toFixed(2) + ' ' + y.toFixed(2)
  const edge = (a: Point, b: Point): Point => {
    const u = b[0] - a[0],
      v = b[1] - a[1]
    const t = Math.min(0.42, 16 / Math.hypot(u, v))
    return [a[0] + u * t, a[1] + v * t]
  }
  let path = 'M' + coord(points[0])
  for (let j = 1; j < points.length - 1; j++) {
    const p = points[j]
    path += 'L' + coord(edge(p, points[j - 1])) + 'Q' + coord(p) + ' ' + coord(edge(p, points[j + 1]))
  }
  return path + 'L' + coord(points[points.length - 1])
}
export function arrange(plan: Blueprint) {
  const all = [...plan.zones.flatMap((z) => [z.start, z.end]), ...plan.lines.flatMap((l) => l.points)]
  const left = Math.min(...all.map((p) => p[0])),
    top = Math.min(...all.map((p) => p[1]))
  const project = ([x, y]: Point): Point => [
    Math.round((x - left) * dx) + 200,
    Math.round((y - top) * dy) + 112,
  ]
  const objects = new Map<string, Box>()
  function register(p: Point, w: number, h: number) {
    const box = rect(project(p), w, h)
    objects.set(pointKey(p), box)
    return box
  }
  const pools = plan.pools.map((pool) => ({ ...pool, box: register(pool.at, poolWidth, poolHeight) }))
  const gates = plan.gates.map((g) => ({ ...g, box: register(g.at, gateSize, gateSize) }))
  const lines = plan.lines.map((l) => {
    const raw = l.points.map(project)
    const from = objects.get(pointKey(l.points[0]))!,
      to = objects.get(pointKey(l.points.at(-1)!))!
    const points = [cut(raw[0], raw[1], from), ...raw.slice(1, -1), cut(raw.at(-1)!, raw.at(-2)!, to)]
    return { ...l, from, to, points, path: rounded(points) }
  })
  const occupied = [...objects.values()]
  function reserve(choices: Box[]) {
    const found = choices.find(
      (b) => !occupied.some((a) => overlap(a, b, 7)) && !lines.some((l) => crosses(l.points, b, 5)),
    )
    if (found) occupied.push(found)
    return found
  }
  const zones = plan.zones.map((z) => {
    const [x, y] = project(z.start),
      [x2, y2] = project(z.end)
    const box = rect([(x + x2) / 2, (y + y2) / 2 - 15], x2 - x + 248, y2 - y + 136)
    const w = Math.min(
      box.w - 24,
      Array.from(z.title).reduce((sum, ch) => sum + (/[ -~]/.test(ch) ? 8 : 13), 12),
    )
    const tag = reserve(
      [x - 113 + w / 2, x2 + 113 - w / 2, box.x].flatMap((a) =>
        [-61, -50].map((k) => rect([a, y + k], w, 21)),
      ),
    )
    return { ...z, box, tag }
  })
  const labels = gates.map(({ box: { x, y } }) => {
    const choices: Box[] = []
    for (const w of [172, 136, 98, 74]) {
      const h = w >= 136 ? 44 : 35
      for (const sign of [1, -1]) choices.push(rect([x + sign * (w / 2 + 32), y], w, h))
      for (const sign of [1, -1]) choices.push(rect([x, y + sign * (h / 2 + 30)], w, h))
    }
    for (const w of [136, 106, 78]) {
      for (const ax of [1, -1])
        for (const ay of [1, -1]) {
          for (const [k, j] of [
            [3, 28],
            [26, 14],
            [2, 42],
            [40, 3],
          ])
            choices.push(rect([x + ax * (k + w / 2), y + ay * (j + 16)], w, 32))
        }
    }
    for (const w of [138, 106, 78]) {
      for (const ax of [1, -1])
        for (const ay of [1, -1]) {
          for (const [k, j] of [
            [39, 0],
            [27, 27],
            [27, 34],
            [0, 42],
            [18, 55],
          ])
            choices.push(rect([x + ax * (k + w / 2), y + ay * j], w, 26))
        }
      for (const ay of [1, -1]) choices.push(rect([x, y + ay * 41], w, 24))
    }
    return reserve(choices)
  })
  const bounds = [...occupied, ...zones.map((z) => z.box), ...all.map((p) => rect(project(p), 0, 0))]
  const x1 = Math.min(...bounds.map((b) => b.x - b.w / 2)) - 21,
    y1 = Math.min(...bounds.map((b) => b.y - b.h / 2)) - 21
  const width = Math.max(...bounds.map((b) => b.x + b.w / 2)) + 21,
    height = Math.max(...bounds.map((b) => b.y + b.h / 2)) + 21
  return { ...plan, pools, gates, lines, zones, labels, width, height, x1, y1 }
}
export type RouteLayout = ReturnType<typeof arrange>
