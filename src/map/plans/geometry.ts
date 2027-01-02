import { outletFor } from './outlets'
import { controlPoint } from '../marks'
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
// Sample the actual curve for collision checks as well as for the preview,
// export and interactive drawing. An extended arm may start with a straight run.
function exchange(points: Point[], input: boolean) {
  const route = input ? points.slice().reverse() : points.slice()
  const [x, y] = route[0],
    [u, v] = route[1]
  const sign = Math.sign(v - y)
  // Leave the step along a fork, then turn toward the centre of the
  // molecule. The last segment hits the long edge at a right angle.
  const end = v - (route.length === 2 ? 35 * sign : 0)
  const start = y + 16 * sign
  const branch = x + 8 * Math.sign(u - x)
  const curve = Array.from({ length: 17 }, (_, i): Point => {
    const t = i / 16
    const d = t * t * (3 - 2 * t)
    const rise = t + 0.73 * t * (1 - t) * (1 - 2 * t)
    return [branch + (u - branch) * d, start + (end - start) * rise]
  })
  curve.push([u, end + sign * 1.5])
  curve.push(...route.slice(2))
  return input ? curve.reverse() : curve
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
  const pools = plan.pools.map((pool) => ({
    ...pool,
    box: register(pool.at, pool.width ?? poolWidth, poolHeight),
  }))
  const gates = plan.gates.map((g) => ({ ...g, box: register(g.at, gateSize, gateSize) }))
  const repeats = plan.repeats.map((g) => ({ ...g, box: register(g.at, gateSize, gateSize) }))
  const continuations = plan.continuations.map((z) => ({ ...z, box: register(z.at, 202, 60) }))
  const lines = plan.lines.map((l) => {
    const raw = l.points.map(project)
    const from = objects.get(pointKey(l.points[0]))!,
      to = objects.get(pointKey(l.points.at(-1)!))!
    const cutLine = [cut(raw[0], raw[1], from), ...raw.slice(1, -1), cut(raw.at(-1)!, raw.at(-2)!, to)]
    const points = l.exchange ? exchange(raw, l.port < 0) : cutLine
    if (l.exchange && raw.length > 2) {
      if (l.port < 0) points[0] = cutLine[0]
      else points[points.length - 1] = cutLine.at(-1)!
    }
    return { ...l, from, to, points, path: rounded(points) }
  })
  const summaries = plan.summaries.map((z) => ({ ...z, box: rect(project(z.at), z.width, 119) }))
  const occupied = [...objects.values(), ...summaries.map((s) => s.box)]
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
  const labels = gates.map(({ box: { x, y }, caption }) => {
    if (caption) return reserve([rect(project(caption.at), caption.width, caption.height)])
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
  const notes = gates.map(({ box: g }, i) => {
    const text = controlPoint(plan.steps[i])
    const label = labels[i]
    if (!text || !label) return
    const w = Math.ceil(Array.from(text).reduce((n, c) => n + (/[ -~]/.test(c) ? 7.9 : 13), 25))
    const choices: Box[] = []
    for (const k of [1, -1]) {
      choices.push(rect([label.x, label.y + k * (label.h / 2 + 20)], w, 24))
      choices.push(rect([g.x + k * (w / 2 + 32), g.y], w, 24))
      choices.push(rect([g.x, g.y + k * 43], w, 24))
    }
    for (const x of [1, -1])
      for (const y of [1, -1])
        for (const d of [21, 39, 60]) choices.push(rect([g.x + x * (w / 2 + 23), g.y + y * d], w, 24))
    for (const x of [1, -1])
      for (const y of [1, -1])
        for (const d of [16, 34, 56, 72])
          for (const e of [1, 34, 58]) choices.push(rect([g.x + x * (w / 2 + e), g.y + y * d], w, 24))
    // A tall margin is preferable to writing over the neighbouring reaction.
    for (const x of [1, -1])
      for (const y of [1, -1])
        for (const d of [86, 100, 120])
          for (const e of [-24, 1, 47, 95]) choices.push(rect([g.x + x * (w / 2 + e), g.y + y * d], w, 24))
    const box = reserve(choices)
    if (box) return { box, text }
  })

  // Locate compartments from the stated reaction sites, never from chapter
  // colours. A transporter is the boundary, not an extra matrix reaction.
  const matrix = (place: string) =>
    (/线粒体|基质/.test(place) && !/外膜|内膜/.test(place)) || /内膜基质侧/.test(place)
  const mito = (place: string) => matrix(place) || /内膜/.test(place)
  const allInside = plan.steps.every((s) => mito(s.place))
  const regions: number[][] = []
  plan.steps.forEach((s, i) => {
    if (!mito(s.place)) return
    const previous = regions.at(-1)
    if (previous?.at(-1) === i - 1) previous.push(i)
    else regions.push([i])
  })
  const compartments = regions
    .flatMap((group) => {
      // In integrated maps the respiratory chain occupies a separate wing.
      const last = group.findLastIndex((i) => matrix(plan.steps[i].place))
      return last >= 0 && group.length - last > 4
        ? [group.slice(0, last + 1), group.slice(last + 1)]
        : [group]
    })
    .map((group) => {
      const inside = group.filter((i) => matrix(plan.steps[i].place))
      const membrane = !inside.length
      const content =
        membrane || allInside
          ? group
          : group.filter(
              (i) =>
                inside.includes(i) ||
                /内膜基质侧/.test(plan.steps[i].place) ||
                (i > inside[0] && i < inside.at(-1)!),
            )
      const items: Box[] = allInside ? [...occupied, ...zones.map((z) => z.box)] : []
      if (!allInside)
        for (const i of content) {
          const gate = gates[i]
          items.push(gate.box)
          const label = labels[i]
          if (label) items.push(label)
          const note = notes[i]
          if (note) items.push(note.box)
          for (const index of [...gate.inputs, ...gate.outputs]) {
            const p = pools[index]
            if ([...p.madeBy, ...p.usedBy].every((j) => group.includes(j))) items.push(p.box)
          }
        }
      // Leave clear channels through text and ports on either side of the
      // membrane. Expand only into space free of unrelated reaction centres.
      const x1 = Math.min(...items.map((b) => b.x - b.w / 2)) - 14,
        x2 = Math.max(...items.map((b) => b.x + b.w / 2)) + 14
      const y1 = Math.min(...items.map((b) => b.y - b.h / 2)) - 16,
        y2 = Math.max(...items.map((b) => b.y + b.h / 2)) + 16
      let frame = rect([(x1 + x2) / 2, (y1 + y2) / 2], x2 - x1, y2 - y1)
      const outside = gates.filter((_, i) => !group.includes(i))
      for (let pass = 0; pass < 8; ++pass) {
        let changed = false
        for (const b of occupied) {
          if (!overlap(frame, b, 4)) continue
          const u = Math.abs(frame.x - b.x) + b.w / 2 + 7 - frame.w / 2
          const v = Math.abs(frame.y - b.y) + b.h / 2 + 7 - frame.h / 2
          if (u <= 0 && v <= 0) continue
          const dx = Math.max(0, u),
            dy = Math.max(0, v)
          const next = rect(
            [frame.x + (Math.sign(b.x - frame.x) * dx) / 2, frame.y + (Math.sign(b.y - frame.y) * dy) / 2],
            frame.w + dx,
            frame.h + dy,
          )
          if (outside.some((g) => overlap(next, g.box, 2))) continue
          frame = next
          changed = true
        }
        if (!changed) break
      }
      const title = membrane ? '线粒体内膜' : group.length === inside.length ? '线粒体基质' : '线粒体'
      // Three diagrams have an elbow in the membrane. Keep the cytosolic
      // return arm, the secretion signal and the blood-borne ketone outside.
      let l = frame.x - frame.w / 2,
        r = frame.x + frame.w / 2,
        t = frame.y - frame.h / 2
      const bottom = frame.y + frame.h / 2
      let corners: Point[] = []
      if (plan.name === '乳酸循环') t = gates[17].box.y - 28
      if (plan.name === '糖异生') {
        const arm = pools[gates[1].inputs[0]].box.x
        r = arm + 215
        const bend = gates[1].box.y + 60
        const note = notes[1]?.box
        const shoulder = note ? note.x + note.w / 2 + 8 : arm + 166
        corners = [
          [r, bend - 32],
          [shoulder, bend - 32],
          [shoulder, bend],
          [arm + 105, bend],
          [arm + 105, bottom],
        ]
      }
      if (plan.name === '进食后的储能' && membrane) {
        const release = gates[59].box
        const shoulder = release.x - 150
        const bend = release.y + 132
        l -= 18
        r += 16
        t -= 36
        corners = [
          [shoulder, t],
          [shoulder, bend],
          [r, bend],
          [r, bottom],
        ]
      }
      if (plan.name === '脂肪动员与酮体供能' && group[0] === 43) {
        const uptake = gates[43].box
        const channel = uptake.x - 240
        t = uptake.y - 38
        corners = [
          [channel, uptake.y + 6],
          [channel, t],
          [r, t],
          [r, bottom],
        ]
      }
      let outline: Point[] = [
        [l, t],
        [r, t],
        [r, bottom],
        [l, bottom],
        [l, t],
      ]
      if (corners.length) {
        if (plan.name === '脂肪动员与酮体供能')
          outline = [[l, corners[0][1]], ...corners, [l, bottom], [l, corners[0][1]]]
        else outline = [[l, t], ...(membrane ? [] : [[r, t] as Point]), ...corners, [l, bottom], [l, t]]
      }
      return { box: rect([(l + r) / 2, (t + bottom) / 2], r - l, bottom - t), title, content, outline }
    })
  const bounds = [
    ...occupied,
    ...compartments.map((z) => z.box),
    ...zones.map((z) => z.box),
    ...all.map((p) => rect(project(p), 0, 0)),
  ]
  const x1 = Math.min(...bounds.map((b) => b.x - b.w / 2)) - 21,
    y1 = Math.min(...bounds.map((b) => b.y - b.h / 2)) - 21
  const width = Math.max(...bounds.map((b) => b.x + b.w / 2)) + 21,
    height = Math.max(...bounds.map((b) => b.y + b.h / 2)) + 21
  // Reserve only unused horizontal space. A dotted reading link must never
  // displace a reaction, enlarge the camera bounds or cross a membrane.
  const used = new Set<string>()
  const placed = new Set<string>()
  const outlets = pools.flatMap(({ id, box: pool }) => {
    if (placed.has(id)) return []
    const link = outletFor(id, plan.name, used)
    if (!link) return []
    const w = Math.max(
      100,
      Math.ceil(Array.from(link.label).reduce((n, c) => n + (/[ -~]/.test(c) ? 9 : 15), 33)),
    )
    const h = 42
    const { x, y } = pool
    for (const side of [1, -1]) {
      const anchor = x + side * (pool.w / 2 + 4)
      const end = anchor + side * 34
      const box = rect([end + (side * w) / 2, y], w, h)
      const strip = rect([(end + anchor) / 2, y], 34, 2)
      if (box.x - w / 2 < x1 + 10 || box.x + w / 2 > width - 10) continue
      if (occupied.some((b) => overlap(b, box, 7) || (b !== pool && overlap(b, strip, 5)))) continue
      if (lines.some((l) => crosses(l.points, box, 5) || crosses(l.points, strip, 3))) continue
      if (compartments.some((c) => crosses(c.outline, box, 5) || crosses(c.outline, strip, 4))) continue
      placed.add(id)
      used.add(link.name)
      occupied.push(box, strip)
      return [{ ...link, box, pool, side, end }]
    }
    return []
  })
  return {
    ...plan,
    pools,
    gates,
    repeats,
    continuations,
    summaries,
    lines,
    zones,
    labels,
    notes,
    compartments,
    outlets,
    width,
    height,
    x1,
    y1,
  }
}
export type RouteLayout = ReturnType<typeof arrange>

// The plate and the mask occupy the same area. A zoomed-out network
// thumbnail can optionally shorten its ports to the miniature text.
export function outletPath({ pool, side, end }: RouteLayout['outlets'][number]) {
  return 'M' + (pool.x + side * (pool.w / 2 + 5)) + ' ' + pool.y + 'H' + end
}
export function inkPath(line: RouteLayout['lines'][number], extents?: Map<Box, Pick<Box, 'w' | 'h'>>) {
  function end(b: Box, p: Point): Point {
    const extent = extents?.get(b)
    const x = p[0] - b.x,
      y = p[1] - b.y
    if (b.w === gateSize) return [b.x + (16 * x) / Math.hypot(x, y), b.y + (16 * y) / Math.hypot(x, y)]
    if (!extent) return p
    const k = Math.min(1, (extent.w / 2 + 4) / Math.abs(x), (extent.h / 2 + 4) / Math.abs(y))
    return [b.x + k * x, b.y + k * y]
  }
  const points = line.points.slice()
  points[0] = end(line.from, points[0])
  points[points.length - 1] = end(line.to, points.at(-1)!)
  return rounded(points)
}
