import { lessons } from '../data/lessons'
import { overlap, type Box, type RouteLayout } from './plans/geometry'
import { pad } from '../ui/context'

export const readingScale = 0.46
// The carbon-only layer has short numeric labels, readable below the
// threshold where full molecule names give way to stage navigation.
export const carbonScale = 0.3

export function intervals(map: RouteLayout) {
  const { stops } = lessons[map.name]
  return stops.map(([n, title], j) => {
    const start = n - 1
    const end = (stops[j + 1]?.[0] ?? map.gates.length + 1) - 1
    return { start, end, title, index: n === end ? pad(n) : pad(n) + '–' + pad(end) }
  })
}

// Work in screen pixels. Labels are placed once for a given scale, independent
// of the pan offset. If space is tight keep the current stage and both ends
// first. Opening the diagram never changes the position of a question.
export function placeStops(map: RouteLayout, zoom: number, active: number, width = 0, height = 0) {
  const w = (map.width - map.x1) * zoom
  const h = (map.height - map.y1) * zoom
  const gutterX = Math.max(0, Math.min(125, (width - w) / 2 - 7))
  const gutterY = Math.max(0, Math.min(70, (height - h) / 2 - 12))
  const pools = map.pools.map(({ box: b }) => ({
    x: (b.x - map.x1) * zoom,
    y: (b.y - map.y1) * zoom,
    w: b.w * zoom,
    h: b.h * zoom,
  }))
  const anchors = intervals(map).map((item, i, list) => {
    const { start, end } = item
    const current = active >= start && active < end
    const boxes = map.gates.slice(start, end).map((g) => g.box)
    const left = Math.min(...boxes.map((b) => b.x))
    const top = Math.min(...boxes.map((b) => b.y))
    const right = Math.max(...boxes.map((b) => b.x))
    const bottom = Math.max(...boxes.map((b) => b.y))
    const gate = boxes.slice(0, Math.ceil(boxes.length / 2)).reduce((best, b) => {
      const score = (p: Box) => Math.hypot(p.x - (left + right) / 2, p.y - (top + bottom) / 2)
      return score(b) < score(best) ? b : best
    })
    const x = (gate.x - map.x1) * zoom,
      y = (gate.y - map.y1) * zoom
    return { ...item, current, x, y, priority: current ? 0 : i === 0 ? 1 : i === list.length - 1 ? 2 : 3 }
  })
  function place(first?: number, dense = false) {
    const occupied: Box[] = []
    const bound = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
    const priority = (p: (typeof anchors)[number]) => (p.current ? 0 : p.start === first ? 0.5 : p.priority)
    const result = anchors
      .slice()
      .sort((a, b) => priority(a) - priority(b))
      .flatMap((a) => {
        const cells = Array.from(a.title).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.64 : 1), 0)
        const width = dense
          ? Math.max(56, Math.ceil(cells * 12 + 12))
          : Math.max(68, Math.ceil(cells * 13 + 19))
        const height = dense ? 34 : 38
        const quiet = dense ? 4 : 7
        if (width + 4 > w + 2 * gutterX || height + quiet + 3 > h + 2 * gutterY) return []
        const locations: (Box & { cost: number })[] = []
        for (const dy of dense
          ? [0, -20, 20, -38, 38, -58, 58, -76, 76, -96, 96, -112, 112]
          : [0, -27, 27, -47, 47, -72, 72, -92, 92]) {
          for (const dx of [0, width / 2 + 12, -width / 2 - 12, width + 3, -width - 3, 116, -116]) {
            const x = bound(a.x + dx, width / 2 + 2 - gutterX, w - width / 2 - 2 + gutterX)
            const y = bound(a.y + dy, height / 2 + 3 - gutterY, h - height / 2 - quiet + gutterY)
            const box = { x, y, w: width, h: height }
            const distance = Math.hypot(x - a.x, y - a.y)
            if (distance > (a.current ? 130 : 118) || occupied.some((b) => overlap(b, box, dense ? 3 : 5)))
              continue
            const covers = anchors.filter((p) => overlap(box, { ...p, w: 9, h: 9 }, 1)).length
            const obscured = pools.filter((p) => overlap(p, box, 2)).length
            locations.push({ ...box, cost: distance + covers * 60 + Math.min(4, obscured) * 19 })
          }
        }
        const box = locations.sort((b, c) => b.cost - c.cost)[0]
        if (!box) return []
        occupied.push(box)
        return [{ ...a, box, dense }]
      })
    return result.sort((a, b) => a.start - b.start)
  }
  let best = place()
  for (const a of anchors) {
    if (best.length === anchors.length) break
    if (best.some((s) => s.start === a.start)) continue
    const retry = place(a.start)
    if (retry.length > best.length) best = retry
  }
  // When a phone has very little vertical space, try slightly smaller
  // controls before omitting a label. Never shrink the text with the map.
  if (width && height && best.length < anchors.length && Math.max(w, h) >= 180) {
    for (const first of [undefined, ...anchors.map((a) => a.start)]) {
      const retry = place(first, true)
      if (retry.length > best.length) best = retry
      if (best.length === anchors.length) break
    }
  }
  return best
}

export function FlowStops({
  map,
  zoom,
  current,
  go,
  scale = 1,
  width = 0,
  height = 0,
}: {
  map: RouteLayout
  zoom: number
  current: number
  go: (i: number) => void
  scale?: number
  width?: number
  height?: number
}) {
  const stops = placeStops(map, zoom, current, width, height)
  if (!stops.length) return null
  return (
    <div
      className="flow-stops"
      data-dense={stops[0].dense || undefined}
      style={{ transform: 'scale(' + scale / zoom + ')' }}
    >
      <svg width={(map.width - map.x1) * zoom} height={(map.height - map.y1) * zoom} aria-hidden="true">
        {stops.map(({ x, y, box, start, current }) => (
          <g key={start} stroke={current ? 'var(--accent)' : 'var(--print-meta)'} strokeWidth={1.3}>
            <line x1={x} y1={y} x2={box.x} y2={box.y} />
            <circle cx={x} cy={y} r={3.5} fill="var(--paper)" />
          </g>
        ))}
      </svg>
      {stops.map(({ start, title, index, box, current }) => (
        <button
          className="nopan nodrag"
          key={start}
          type="button"
          aria-current={current ? 'step' : undefined}
          aria-label={'放大第 ' + index + ' 步 · ' + title}
          onClick={() => go(start)}
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          <small>{index}</small>
          <strong>{title}</strong>
        </button>
      ))}
    </div>
  )
}

export function LessonSteps({
  map,
  current,
  go,
}: {
  map: RouteLayout
  current: number
  go: (i: number) => void
}) {
  return (
    <nav className="lesson-steps" aria-label="按反应阶段读图">
      {intervals(map).map(({ start, end, title, index }) => (
        <button
          key={start}
          type="button"
          onClick={() => go(start)}
          aria-current={start <= current && current < end ? 'step' : undefined}
        >
          <span>{index}</span>
          {title}
        </button>
      ))}
    </nav>
  )
}
