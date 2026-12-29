import { network, pageSize, typography } from './network'

// Use discrete sizes in paper coordinates. A pan never changes which labels
// won a place, and a pinch only recomputes the layout at a scale boundary.
export const paperScales = [
  0.065, 0.095, 0.12, 0.15, 0.18, 0.24, 0.3, 0.36, 0.42, 0.5, 0.58, 0.66, 0.74, 0.86, 1,
]
export function paperScale(zoom: number) {
  return paperScales.findLast((z) => z <= zoom + Math.min(0.018, zoom * 0.04)) ?? paperScales[0]
}

type Label = (typeof network.labels)[number]
type Box = { x: number; y: number; w: number; h: number }
const major = new Set([
  '糖酵解',
  '三羧酸循环',
  '尿素循环',
  '糖异生',
  '脂肪酸 β 氧化',
  '氧化磷酸化',
  '嘌呤从头合成',
  '嘧啶从头合成',
  '甲硫氨酸循环',
  '视觉循环',
])
const secondary = new Set([
  '脂肪动员',
  '乳酸循环',
  '酮体生成',
  '糖原合成',
  '糖原分解',
  '丙酮酸氧化',
  '转氨基作用',
  '氧化脱氨基',
  '胸苷酸合成',
  '叶酸活化',
  '脂质消化与吸收',
  'NADH 呼吸链',
  '维生素 D₃ 活化',
  '戊糖 · 非氧化',
])
const junctions = new Set([
  '葡萄糖',
  '丙酮酸',
  '乙酰CoA',
  'G6P',
  '乳酸',
  '氨基酸',
  '氨',
  '脂肪酸',
  'ATP',
  'IMP',
  'UMP',
  '糖原',
])
const isPool = (style: Label['style']) => style === 'molecule' || style === 'branch' || style === 'shared'

function order({ text, style }: Label, active: boolean) {
  if (style === 'entry') return active ? 0 : major.has(text) ? 3 : 6
  if (style === 'title') return 4
  if (isPool(style)) return active ? 1 : junctions.has(text) ? 5 : style === 'molecule' ? 9 : 8
  if (style === 'key' || style === 'enzyme') return active ? 2 : 10
  if (style === 'flow' || style === 'material') return active ? 7 : 11
  return active ? 10 : 12
}

function threshold({ text, style }: Label, active: boolean, focus: boolean) {
  if (style === 'entry') return active || major.has(text) ? 0 : secondary.has(text) ? 0.24 : 0.3
  if (style === 'title') return 0.3
  if (isPool(style)) {
    if (active) return junctions.has(text) ? 0.18 : 0.3
    if (junctions.has(text)) return 0.36
    return style === 'molecule' ? (focus ? 0.74 : 0.58) : 0.5
  }
  if (style === 'key' || style === 'enzyme') return active ? 0.5 : 0.74
  if (style === 'flow' || style === 'material') return active ? 0.58 : 0.86
  if (style === 'chapter' || style === 'location') return 0.58
  return active ? 0.74 : 1
}

// The printed strokes are absolute M/L/H/V paths with a few Q/C bends.
// Treat the control polygon as a conservative guide for the bends. Only
// the small-scale layout needs it. The rendered curves stay untouched.
type Point = { x: number; y: number }
const strokes = new Map<string, Point[]>()
function inkOf(key: string) {
  const previous = strokes.get(key)
  if (previous) return previous
  const points: Point[] = []
  for (const line of network.lines) {
    if (!line.owners.includes(key)) continue
    let x = 0,
      y = 0
    for (const [, op, args] of line.d.matchAll(/([MLHVQC])([^MLHVQC]+)/g)) {
      const coords = args.trim().split(/\s+/).map(Number)
      for (let i = 0; i < coords.length;) {
        const a = op === 'V' ? x : coords[i++]
        const b = op === 'H' ? y : coords[i++]
        if (op !== 'M') {
          const n = Math.ceil(Math.hypot(a - x, b - y) / 8)
          for (let j = 1; j < n; j++) points.push({ x: x + ((a - x) * j) / n, y: y + ((b - y) * j) / n })
        }
        points.push({ x: a, y: b })
        x = a
        y = b
      }
    }
  }
  strokes.set(key, points)
  return points
}

function inkHits(box: Box, ink: Point[], pad: number, limit = 1) {
  let hits = 0
  for (const p of ink) {
    if (Math.abs(p.x - box.x) < box.w / 2 + pad && Math.abs(p.y - box.y) < box.h / 2 + pad) {
      hits++
      if (hits >= limit) break
    }
  }
  return hits
}

// Keep the selected title near its printed anchor, leaving the reaction
// underneath visible and tappable even when its entire length is very short.
function clearLine(box: Box, ink: Point[], scale: number) {
  const pad = (scale < 0.3 ? 2.5 : 3.5) / scale
  let best = box,
    fewest = inkHits(box, ink, pad, Infinity)
  if (!fewest) return box
  for (let pixels = 1; pixels <= 40; pixels++) {
    const offset = pixels / scale
    for (const [dx, dy] of [
      [0, -offset],
      [0, offset],
      [-offset, 0],
      [offset, 0],
      [-offset, -offset],
      [offset, -offset],
      [-offset, offset],
      [offset, offset],
    ]) {
      const moved = { ...box, x: box.x + dx, y: box.y + dy }
      if (
        moved.x < moved.w / 2 + 2 ||
        moved.x > pageSize.width - moved.w / 2 - 2 ||
        moved.y < moved.h / 2 + 2 ||
        moved.y > pageSize.height - moved.h / 2 - 2
      )
        continue
      const hits = inkHits(moved, ink, pad, fewest)
      if (!hits) return moved
      if (hits < fewest) {
        best = moved
        fewest = hits
      }
    }
  }
  return best
}

// At the outermost zoom a long title can cover half the drawing.
// Its full name stays in the toolbar and the accessible description.
const tinyNames: Record<string, string> = {
  'α-酮酸的去路': 'α-酮酸',
  进食后的储能: '餐后储能',
  空腹时的血糖维持: '空腹血糖',
}

// Estimate outer text bounds plus the background and clearance. Keep the
// original anchor even when the name yields to a higher priority neighbour.
export function paperLabels(scale: number, focus?: string, practice = false) {
  const boxes: Box[] = []
  const ink = focus && scale < 0.66 ? inkOf(focus) : []
  const labels = network.labels.map((label, i) => {
    const { key, style, x, y, owners } = label
    const text = key && scale < 0.12 ? (tinyNames[label.text] ?? label.text) : label.text
    const active = !!focus && owners.includes(focus)
    const size = typography[style][0]
    const width = [...text].reduce(
      (n, c) => n + (/[a-z0-9]/.test(c) ? 0.62 : /[A-Z]/.test(c) ? 0.78 : /[ -~]/.test(c) ? 0.48 : 1.04),
      0,
    )
    const nameSize = scale < 0.3 ? (active ? 11.5 : 10.5) : active ? 13 : 11.5
    const min = key ? nameSize : active ? 11 : 10.5
    const k = scale >= 1 ? 1 : Math.max(1, min / (scale * size))
    const chip = key || (active && isPool(style))
    const w = (width * size + (chip ? 12 : 4)) * k
    const h = (chip ? (key ? 32 : 30) : size * 1.2 + 1) * k
    const clamp = (pos: number, extent: number, limit: number) =>
      Math.max(extent / 2 + 4, Math.min(pos, limit - extent / 2 - 4))
    const anchor = {
      x: scale < 1 ? clamp(x, w, pageSize.width) : x,
      y: scale < 1 ? clamp(y, h, pageSize.height) : y,
      w,
      h,
    }
    const box = active && key ? clearLine(anchor, ink, scale) : anchor
    const eligible =
      (!key || active || !inkHits(box, ink, 2 / scale)) &&
      (!practice || !!key || i < 3) &&
      scale >= threshold(label, active, !!focus) &&
      (label.owners.length > 0 || i < 3 || scale >= 1)
    return {
      i,
      text,
      active,
      priority: order(label, active),
      eligible,
      visible: false,
      k,
      box,
      pool: !!label.owners.length && isPool(style),
      point: false,
    }
  })
  // At reading scale the original print layout has already been checked for
  // crossings. At smaller scales, fit labels into the space won by each route.
  for (const item of labels.filter((l) => l.eligible).sort((a, b) => a.priority - b.priority)) {
    const { x, y, w, h } = item.box
    const gap = 2.4 / scale
    if (
      scale < 1 &&
      item.priority > 0 &&
      (y - h / 2 < 0 ||
        y + h / 2 > pageSize.height ||
        boxes.some(
          (b) => Math.abs(b.x - x) < (b.w + w) / 2 + gap && Math.abs(b.y - y) < (b.h + h) / 2 + gap,
        ))
    )
      continue
    boxes.push(item.box)
    item.visible = true
  }
  for (const {
    i,
    visible,
    box: { x, y },
  } of labels) {
    const anchor = network.labels[i]
    if (visible || !anchor.key || scale < 0.24) continue
    const padding = 5 / scale
    labels[i].point =
      !inkHits({ x, y, w: 0, h: 0 }, ink, padding) &&
      !boxes.some((b) => Math.abs(b.x - x) < b.w / 2 + padding && Math.abs(b.y - y) < b.h / 2 + padding)
  }
  return labels
}

export function keepPaperRoute(
  v: { zoom: number; x: number; y: number },
  key: string,
  w: number,
  h: number,
) {
  const { zoom } = v
  const active = paperLabels(paperScale(zoom), key).filter(
    (l) => l.active && (l.visible || l.pool || network.labels[l.i].ports?.length),
  )
  function fit(span: number, axis: 'x' | 'y', size: 'w' | 'h') {
    const page = (axis === 'x' ? pageSize.width : pageSize.height) * zoom
    if (page <= span) return (span - page) / 2
    const lo =
      Math.min(...active.map(({ box, visible }) => box[axis] - (visible ? box[size] / 2 : 8))) * zoom
    const hi =
      Math.max(...active.map(({ box, visible }) => box[axis] + (visible ? box[size] / 2 : 8))) * zoom
    const label = active.find((l) => network.labels[l.i].key === key)!.box
    const center = span / 2 - (lo + hi) / 2
    // For a composite spanning several regions, favour its selected name.
    const offset =
      hi - lo <= span - 28
        ? center
        : Math.max(
            14 - (label[axis] - label[size] / 2) * zoom,
            Math.min(center, span - 14 - (label[axis] + label[size] / 2) * zoom),
          )
    return Math.min(0, Math.max(span - page, offset))
  }
  return { x: fit(w, 'x', 'w'), y: fit(h, 'y', 'h'), zoom }
}
