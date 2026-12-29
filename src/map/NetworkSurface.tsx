import { memo, type RefObject } from 'react'
import { useViewport } from '@xyflow/react'
import { molecule, sugars } from '../data/sugars'
import { useApp } from '../ui/context'
import {
  atlas,
  detailScale,
  nearestGate,
  nearViewport,
  sheetLimit,
  siteFor,
  type Site,
} from './networkLayout'
import { NetworkPage } from './NetworkPage'
import { masks, RouteDrawing } from './RouteDrawing'
import { RouteLocator } from './RouteLocator'
import { screenInk as ink, poolMark } from './marks'
import { inkPath, type Box } from './plans/geometry'
import { pageSize } from './network'

type Props = {
  site: Site
  touching: RefObject<boolean>
  w: number
  h: number
  current: number
  choices: number[]
  mask: ReturnType<typeof masks>
  locate: (key: string) => void
  open: (key: string, index?: number) => void
  pick: (key: string, index: number) => void
  reveal: (site: Site, b: Box) => void
}
export function ZoomLevel() {
  const { zoom } = useViewport()
  return <output aria-label="总图缩放比例">{Math.round(zoom * 100)}%</output>
}

// Miniatures use the exact paths of the full drawings. In an exercise the
// non-active routes carry geometry only, including in tooltips and ARIA.
const Sketch = memo(function Sketch({
  a,
  practice,
  names,
  current,
  open,
}: {
  a: Site
  practice: boolean
  names: boolean
  current: number
  open: Props['open']
}) {
  const { map, route, scale } = a
  const width = map.width - map.x1,
    height = map.height - map.y1
  const pools = map.pools.map(({ id, box }) => {
    const short = names && !practice ? molecule(id).short : ''
    const label = short.length <= 10 ? short : ''
    const mark = !practice ? poolMark(id) : ''
    const color = mark ? ink[mark] : 'var(--print-ink)'
    const weight = Array.from(label).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.65 : 1), 0)
    const size = Math.min(36, 172 / weight)
    return { label, color, box, size, w: label ? size * weight + 12 : 86, h: label ? size + 6 : 24 }
  })
  const extent = new Map(pools.map((p) => [p.box, p]))
  return (
    <div
      className="atlas-model"
      style={{
        left: a.x + map.x1 * scale,
        top: a.y + map.y1 * scale,
        width: width * scale,
        height: height * scale,
      }}
    >
      <button
        type="button"
        className="atlas-sketch"
        aria-label={'放大' + route.name + '分步详图'}
        tabIndex={-1}
        onClick={(e) => {
          if (practice || !e.detail) return open(route.key)
          const b = e.currentTarget.getBoundingClientRect()
          const x = a.x + (map.x1 + ((e.clientX - b.left) * width) / b.width) * scale
          const y = a.y + (map.y1 + ((e.clientY - b.top) * height) / b.height) * scale
          open(route.key, nearestGate(a, x, y).index)
        }}
      />
      <svg
        viewBox={[map.x1, map.y1, width, height].join(' ')}
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <g fill="none">
          {!practice &&
            map.compartments.map(({ outline }, i) => (
              <polyline
                key={i}
                points={outline.map((p) => p.join(',')).join(' ')}
                stroke="var(--wire-control)"
                strokeWidth={6}
              />
            ))}
          {map.lines.map((line, i) => (
            <path
              key={i}
              d={inkPath(line, extent)}
              stroke={line.kind === 'material' || practice ? 'var(--print-meta)' : 'var(--print-gold)'}
              strokeWidth={6}
              strokeDasharray={line.kind === 'material' || practice ? undefined : '11 11'}
            />
          ))}
        </g>
        {pools.map(({ label, color, box: b, size }, i) =>
          label ? (
            <text
              key={i}
              x={b.x}
              y={b.y + size * 0.34}
              textAnchor="middle"
              fontSize={size}
              fontWeight={650}
              stroke="var(--paper)"
              strokeWidth="6"
              paintOrder="stroke"
              fill={color}
            >
              {label}
            </text>
          ) : (
            <rect key={i} x={b.x - 42} y={b.y - 11} width="84" height="22" rx="7" fill={color} />
          ),
        )}
        {map.gates.map(({ box: b }, i) => (
          <circle
            key={i}
            cx={b.x}
            cy={b.y}
            r={current === i ? 21 : 14}
            fill={current === i ? 'var(--print-key)' : 'var(--paper)'}
            stroke={current === i ? 'var(--print-key)' : 'var(--mint)'}
            strokeWidth={5}
          />
        ))}
      </svg>
    </div>
  )
})

const Detail = memo(function Detail({ a, level, props }: { a: Site; level: number; props: Props }) {
  const { m, active } = useApp()
  const { site, current, mask, reveal, pick, open } = props
  const { map, route, scale } = a
  return (
    <div className="atlas-detail" style={{ left: a.x, top: a.y, transform: 'scale(' + scale + ')' }}>
      <RouteDrawing
        map={map}
        steps={sugars[route.key].steps}
        markerPrefix={'atlas-' + a.id + '-'}
        active={a === site ? current : -1}
        practice={m.network?.mode === 'practice'}
        mask={a === site ? mask : masks(map, route.key)}
        jump={(i) => pick(route.key, i)}
        reveal={(b) => reveal(a, b)}
        layer="全部"
        lang={m.lang}
        zoom={level}
        carbon={active('carbon')}
        follow={open}
      />
    </div>
  )
})
// These dashed threads match identical pools across the route outlines.
// Do not imply a new reaction or transport by adding a direction.
function SharedPools({ site }: { site: Site }) {
  const v = useViewport()
  const { width, height } = pageSize
  return (
    <svg width={width} height={height} className="atlas-threads" aria-hidden="true">
      {site.map.outlets.map((o) => {
        const target = siteFor(o.key),
          g = target.map.gates[o.step]
        if (target.scale * v.zoom >= detailScale) return null
        const to = [...g.inputs, ...g.outputs].map((i) => target.map.pools[i]).find((p) => p.id === o.id)
        if (!to) return null
        const x = site.x + o.pool.x * site.scale,
          y = site.y + o.pool.y * site.scale
        const tx = target.x + to.box.x * target.scale,
          ty = target.y + to.box.y * target.scale
        if (Math.hypot(tx - x, ty - y) > 630) return null
        return (
          <path
            key={o.key}
            d={`M${x} ${y}C${(x + tx) / 2} ${y} ${(x + tx) / 2} ${ty} ${tx} ${ty}`}
            fill="none"
            stroke="var(--print-shared)"
            strokeWidth={1.35}
            vectorEffect="non-scaling-stroke"
            strokeDasharray="4 5"
          />
        )
      })}
    </svg>
  )
}
export function NetworkSurface(props: Props) {
  const v = useViewport()
  const { m } = useApp()
  const { site, w, h, current, locate, open } = props
  const pos = m.network!
  const practice = pos.mode === 'practice'
  // WebKit and Chromium dispatch touchend to the original target. Keep
  // that layer mounted until the gesture ends, even across zoom levels.
  const frozen = props.touching.current ? pos.view : undefined
  const zoom = frozen?.zoom ?? v.zoom
  if (!pos.detail && zoom <= sheetLimit)
    return (
      <NetworkPage
        selected={site.route.key}
        open={open}
        locate={locate}
        training={practice ? m : undefined}
      />
    )
  return (
    <div className="atlas-ground" role="group" aria-label={practice ? '总图遮挡重建' : '总图分步详图'}>
      {!practice && site.scale * zoom < detailScale && <SharedPools site={site} />}
      {atlas().map((a) => {
        if (!nearViewport(a, v, w, h) && (!frozen || !nearViewport(a, frozen, w, h))) return null
        const { route } = a
        const selected = site === a
        const z = zoom * a.scale
        const detail = z >= detailScale && (!practice || selected)
        const size = Math.min(13, a.width / (a.link.text.length + 5), Math.max(4, 17 / v.zoom))
        return (
          <div
            className="atlas-place"
            key={route.key}
            data-route-key={route.key}
            data-level={detail ? 'steps' : 'outline'}
            data-current={selected || undefined}
          >
            <button
              type="button"
              className="atlas-caption nopan nodrag"
              aria-label={a.link.text + ' ' + route.steps.length + ' 步 · 放大' + route.name}
              title={route.name}
              tabIndex={selected ? 0 : -1}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible'))
                  props.reveal(a, {
                    x: ((a.left + a.right) / 2 - a.x) / a.scale,
                    y: (a.top + 10 - a.y) / a.scale,
                    w: 40,
                    h: 18,
                  })
              }}
              onClick={() => open(route.key)}
              style={{ left: a.left + 4, top: a.top + 2, width: a.width - 8, height: 16, fontSize: size }}
            >
              <strong>{a.link.text}</strong>
              <span>{route.steps.length} 步</span>
            </button>
            {detail ? (
              <Detail a={a} props={props} level={z < 0.72 ? 0.56 : z < 1.35 ? 1 : 1.5} />
            ) : (
              <Sketch
                a={a}
                practice={practice}
                names={z >= 0.21}
                current={selected ? current : -1}
                open={open}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
export function NetworkLocator({ site, current, choices, w, h, open }: Props) {
  const { zoom } = useViewport()
  if (zoom * site.scale < detailScale) return null
  return (
    <RouteLocator
      map={site.map}
      width={w}
      height={h}
      current={current}
      choices={choices}
      locate={(i) => open(site.route.key, i)}
      offset={site}
    />
  )
}
