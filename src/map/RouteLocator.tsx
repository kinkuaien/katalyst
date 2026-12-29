import { useViewport } from '@xyflow/react'
import type { RouteLayout } from './plans/geometry'
import { overlap } from './plans/geometry'

type Props = {
  map: RouteLayout
  width: number
  height: number
  current: number
  choices: number[]
  locate: (step: number) => void
}
// A deliberately text-free inset. Only geometry is shared with the diagram.
// Draw directly from the plan because the fixed positions live in a portal.
export function RouteLocator({ map, width, height, current, choices, locate }: Props) {
  const { x, y, zoom } = useViewport()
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
  const target = map.gates[current]
  const preferred = [
    target.box,
    ...target.inputs.map((i) => map.pools[i].box),
    ...target.outputs.map((i) => map.pools[i].box),
  ]
  if (map.labels[current]) preferred.push(map.labels[current]!)
  const corners = [
    [width - tw - 11, height - th - 11],
    [width - tw - 11, 11],
    [11, 11],
    [11, height - th - 29],
  ]
  const corner = corners
    .map(([left, top]) => {
      const box = {
        x: (left + tw / 2 - x) / zoom,
        y: (top + th / 2 - y) / zoom,
        w: tw / zoom,
        h: th / zoom,
      }
      const count = [...map.gates, ...map.pools].filter((o) => overlap(box, o.box, 6 / zoom)).length
      const blocked = preferred.some((b) => overlap(box, b, 10 / zoom))
      return { left, top, count, blocked }
    })
    .filter((c) => !c.blocked)
    .sort((a, b) => a.count - b.count)[0]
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
          {map.lines.map((wire, i) => (
            <path key={i} d={wire.path} stroke="#7090a9" strokeWidth={1 / scale} fill="none" />
          ))}
          {map.pools.map(({ box: b }, i) => (
            <rect
              key={i}
              x={b.x - b.w / 2}
              y={b.y - b.h / 2}
              width={b.w}
              height={b.h}
              rx="12"
              fill="#849cb2"
            />
          ))}
        </g>
        <rect
          x={X(-x / zoom)}
          y={Y(-y / zoom)}
          width={(scale * width) / zoom}
          height={(scale * height) / zoom}
          fill="#64eaca20"
          stroke="#6cebcd"
          strokeWidth={1.2}
          rx="2"
        />
        <circle cx={X(target.box.x)} cy={Y(target.box.y)} r="3.5" fill="#72ffda" stroke="#10262c" />
      </svg>
    </button>
  )
}
