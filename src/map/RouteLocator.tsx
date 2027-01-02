import { useViewport } from '@xyflow/react'
import type { RouteLayout } from './plans/geometry'
import { overlap } from './plans/geometry'

type Props = {
  map: RouteLayout
  width: number
  height: number
  current: number
  choices: number[]
  mistakes?: boolean[]
  locate: (step: number) => void
  offset?: { x: number; y: number; scale: number }
}
// A deliberately text-free inset. Only geometry is shared with the diagram.
// Draw directly from the plan because the fixed positions live in a portal.
export function RouteLocator({ map, width, height, current, choices, locate, offset, mistakes }: Props) {
  const v = useViewport()
  const x = v.x + (offset?.x ?? 0) * v.zoom,
    y = v.y + (offset?.y ?? 0) * v.zoom,
    zoom = v.zoom * (offset?.scale ?? 1)
  const w = map.width - map.x1,
    h = map.height - map.y1
  const currentBox = map.gates[current].box
  const sx = currentBox.x * zoom + x,
    sy = currentBox.y * zoom + y
  if (width && height && (sx < 0 || sy < 0 || sx > width || sy > height))
    return (
      <button type="button" className="map-return nopan nodrag" onClick={() => locate(current)}>
        定位第 {current + 1} 步
      </button>
    )
  if (
    map.gates.length < 6 ||
    height < 230 ||
    width < 300 ||
    !choices.length ||
    (w * zoom < width * 1.18 && h * zoom < height * 1.18)
  )
    return null
  const unit = Math.min(140, width * 0.235, height * 0.235)
  const scale = Math.min((unit - 10) / w, (unit - 10) / h)
  const tw = Math.max(56, w * scale + 10),
    th = Math.max(56, h * scale + 10)
  // Never cover a label or a tap target with the locator. When there is no
  // free margin the permanent fit and locate controls remain available.
  const occupied = [
    ...map.gates.map((g) => g.box),
    ...map.pools.map((p) => p.box),
    ...map.labels,
    ...map.continuations.map((c) => c.box),
    ...map.summaries.map((c) => c.box),
    ...map.repeats.map((c) => c.box),
    ...map.zones.map((z) => z.tag),
    ...map.notes.map((n) => n?.box),
    ...map.outlets.map((o) => o.box),
  ]
  const corners = [
    [width - tw - 11, height - th - 11],
    [width - tw - 11, 11],
    [11, 11],
    [11, height - th - 29],
    [width - tw - 11, (height - th) / 2],
    [11, (height - th) / 2],
    [(width - tw) / 2, 11],
    [(width - tw) / 2, height - th - 14],
  ]
  const corner = corners
    .map(([left, top]) => {
      const box = {
        x: (left + tw / 2 - x) / zoom,
        y: (top + th / 2 - y) / zoom,
        w: tw / zoom,
        h: th / zoom,
      }
      const blocked = occupied.some((b) => b && overlap(box, b, 5 / zoom))
      return { left, top, blocked }
    })
    .find((c) => !c.blocked)
  if (!corner) return null
  const X = (u: number) => (u - map.x1 - w / 2) * scale + tw / 2
  const Y = (v: number) => (v - map.y1 - h / 2) * scale + th / 2
  return (
    <button
      type="button"
      className="route-locator nopan nodrag"
      aria-label="路线缩略图，点按跳转，回车定位当前步骤"
      title="点按缩略图跳到附近的步骤"
      style={{ width: tw, height: th, left: corner.left, top: corner.top }}
      onClick={(e) => {
        if (!e.detail) {
          locate(current)
          return
        }
        const r = e.currentTarget.getBoundingClientRect()
        const distance = (i: number) => {
          const b = map.gates[i].box
          return Math.hypot(X(b.x) + r.left - e.clientX, Y(b.y) + r.top - e.clientY)
        }
        locate(choices.reduce((best, i) => (distance(i) < distance(best) ? i : best)))
      }}
    >
      <svg width={tw} height={th} aria-hidden="true">
        <g transform={'translate(' + X(0) + ' ' + Y(0) + ') scale(' + scale + ')'}>
          {map.lines
            .filter((l) => !l.reading)
            .map((wire, i) => (
              <path key={i} d={wire.path} stroke="var(--print-meta)" strokeWidth={1 / scale} fill="none" />
            ))}
          {map.pools.map(({ box: b }, i) => (
            <rect
              key={i}
              x={b.x - b.w / 2}
              y={b.y - b.h / 2}
              width={b.w}
              height={b.h}
              rx="12"
              fill="var(--print-ink)"
            />
          ))}
        </g>
        <rect
          x={X(-x / zoom)}
          y={Y(-y / zoom)}
          width={(scale * width) / zoom}
          height={(scale * height) / zoom}
          fill="var(--mint)"
          fillOpacity={0.09}
          stroke="var(--mint)"
          strokeWidth={1.2}
          rx="2"
        />
        <circle
          cx={X(currentBox.x)}
          cy={Y(currentBox.y)}
          r="3.5"
          fill={mistakes ? 'var(--mint)' : 'var(--print-key)'}
          stroke="var(--paper)"
        />
        {mistakes?.map(
          (wrong, i) =>
            wrong && (
              <g
                key={i}
                transform={'translate(' + X(map.gates[i].box.x) + ' ' + Y(map.gates[i].box.y) + ')'}
                data-mark="wrong"
              >
                <circle r={current === i ? 5 : 4} fill="var(--rose)" stroke="var(--paper)" />
                <path d="M-1.6 -1.6L1.6 1.6M-1.6 1.6L1.6 -1.6" stroke="var(--blush)" strokeWidth="1.4" />
              </g>
            ),
        )}
      </svg>
    </button>
  )
}
