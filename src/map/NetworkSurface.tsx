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
import { paperScale } from './networkReading'
import { masks, RouteDrawing } from './RouteDrawing'
import { FlowStops } from './FlowStops'
import { RouteLocator } from './RouteLocator'
import { screenInk as ink, poolMark } from './marks'
import { inkPath, type Box } from './plans/geometry'
import { pageSize } from './network'

import type { ChoiceBoard } from './useChoiceBoard'

type Props = {
  board?: ChoiceBoard
  highlight: boolean
  site: Site
  touching: RefObject<boolean>
  w: number
  h: number
  current: number
  choices: number[]
  mask: ReturnType<typeof masks>
  locate: (key: string) => void
  trace: (key: string) => void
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
  density,
  stops,
  highlight,
  english,
  mistakes,
  current,
  open,
}: {
  a: Site
  practice: boolean
  density: number
  stops: number
  english: boolean
  mistakes?: boolean[]
  highlight: boolean
  current: number
  open: Props['open']
}) {
  const { map, route, scale } = a
  const width = map.width - map.x1,
    height = map.height - map.y1
  const numbered = current >= 0 && density >= 0.29
  const arrow = highlight && !practice && density >= 0.29 ? 'atlas-tip-' + a.id : undefined
  const pools = map.pools.map(({ id, box, count }) => {
    const mol = density && !practice ? molecule(id) : undefined
    const short = !mol
      ? ''
      : (count > 1 ? count + '×' : '') +
        (!english && mol.zh.length <= (density >= 0.29 ? 4 : 3) ? mol.zh : mol.short)
    const mark = !practice ? poolMark(id) : ''
    const color = mark ? ink[mark] : highlight ? 'var(--mint)' : 'var(--print-ink)'
    const weight = Array.from(short).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.7 : 1.03), 0)
    const size = Math.min(42, Math.max(27, 12 / density), (box.w - 14) / weight)
    const label = size * density >= 9.2 ? short : ''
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
        {arrow && (
          <defs>
            <marker
              id={arrow}
              viewBox="0 0 12 12"
              refX={11}
              refY={6}
              markerWidth={19}
              markerHeight={19}
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0 1 L11 6 L0 11 L2 6 Z" fill="var(--mint)" />
            </marker>
          </defs>
        )}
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
          {highlight &&
            map.lines.map((line, i) =>
              line.kind === 'material' ? (
                <path
                  key={'trace' + i}
                  d={inkPath(line, extent)}
                  stroke="var(--mint)"
                  strokeWidth={density ? 21 : 28}
                  strokeLinecap="round"
                  opacity={0.16}
                />
              ) : null,
            )}
          {map.lines
            .filter((l) => !l.reading)
            .map((line, i) => (
              <path
                className={'sketch-wire ' + line.kind}
                markerEnd={
                  arrow && line.kind === 'material' && line.port >= 0 ? 'url(#' + arrow + ')' : undefined
                }
                markerStart={
                  arrow &&
                  line.kind === 'material' &&
                  line.port < 0 &&
                  sugars[route.key].steps[line.step].rev
                    ? 'url(#' + arrow + ')'
                    : undefined
                }
                key={i}
                d={inkPath(line, extent)}
                stroke={
                  line.kind === 'material' || practice
                    ? highlight
                      ? 'var(--mint)'
                      : 'var(--print-meta)'
                    : 'var(--print-gold)'
                }
                strokeWidth={highlight ? (density ? 5.8 : 10) : 5}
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
        {[...map.gates, ...map.repeats].map((gate, j) => {
          const b = gate.box,
            i = 'step' in gate ? gate.step : j
          return (
            <g key={j}>
              <circle
                cx={b.x}
                cy={b.y}
                r={numbered ? 23 : current === i ? 21 : 14}
                data-mark={mistakes?.[i] ? 'wrong' : undefined}
                fill={mistakes?.[i] ? 'var(--rose)' : current === i ? 'var(--mint)' : 'var(--paper)'}
                stroke={mistakes?.[i] ? 'var(--rose)' : 'var(--mint)'}
                strokeWidth={numbered ? 3.5 : highlight ? 7 : 5}
              />
              {numbered && (
                <text
                  x={b.x}
                  y={b.y + 9}
                  textAnchor="middle"
                  fontSize={27}
                  fontWeight={700}
                  fill={mistakes?.[i] ? 'var(--blush)' : i === current ? 'var(--on-mint)' : 'var(--mint)'}
                >
                  {mistakes?.[i] ? '×' : i + 1}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {stops > 0 && (
        <FlowStops map={map} current={current} go={(i) => open(route.key, i)} zoom={stops} scale={scale} />
      )}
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
        board={a === site ? props.board : undefined}
        practice={m.network?.mode === 'practice'}
        mask={a === site ? mask : masks(map, route.key)}
        jump={(i) => pick(route.key, i)}
        reveal={(b) => reveal(a, b)}
        layer="全部"
        lang={m.lang}
        highlight={props.highlight && a === site}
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
        trace={props.trace}
        highlight={props.highlight}
        scale={paperScale(zoom)}
        open={open}
        locate={locate}
        training={practice ? m : undefined}
      />
    )
  return (
    <div
      className="atlas-ground"
      data-focus={props.highlight ? site.route.key : undefined}
      role="group"
      aria-label={practice ? '总图遮挡重建' : '总图分步详图'}
    >
      {!practice && site.scale * zoom < detailScale && <SharedPools site={site} />}
      {atlas().map((a) => {
        if (!nearViewport(a, v, w, h) && (!frozen || !nearViewport(a, frozen, w, h))) return null
        const { route } = a
        const selected = site === a
        const z = zoom * a.scale
        const density = z < 0.22 ? 0 : z < 0.29 ? 0.22 : z < 0.36 ? 0.29 : 0.36
        const level = z < 0.62 ? 0.5 : z < 0.75 ? 0.66 : z < 0.92 ? 0.8 : z < 1.35 ? 1 : 1.5
        const detail = z >= detailScale && (!practice || selected)
        const size = Math.min(13, (a.width - 8) / (a.link.text.length + 5), 17 / zoom)
        const tiny = size * zoom < 9.5
        const captionHeight = Math.min(16, 28 / zoom)
        return (
          <div
            className="atlas-place"
            key={route.key}
            data-route-key={route.key}
            data-level={detail ? 'steps' : 'outline'}
            data-labels={
              detail
                ? level < 0.62
                  ? 'pools'
                  : level < 0.75
                    ? 'enzymes'
                    : level < 0.92
                      ? 'changes'
                      : 'full'
                : density
                  ? 'short'
                  : 'geometry'
            }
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
              style={{
                left: a.left + 4,
                top: a.top + 18 - captionHeight,
                width: a.width - 8,
                height: captionHeight,
                fontSize:
                  tiny && selected ? Math.min((a.width - 8) / (a.link.text.length + 1), 10.5 / zoom) : size,
                borderBottomWidth: Math.min(0.55, 1.35 / zoom),
              }}
            >
              {(!tiny || selected) && <strong>{a.link.text}</strong>}
              {!tiny && <span>{route.steps.length} 步</span>}
            </button>
            {detail ? (
              <Detail a={a} props={props} level={level} />
            ) : (
              <Sketch
                a={a}
                practice={practice}
                english={m.lang === 'en'}
                density={!selected && props.highlight ? 0 : density}
                stops={selected && !practice && z >= 0.12 && z < 0.32 ? z : 0}
                highlight={selected && props.highlight}
                mistakes={practice && selected ? props.mask.mistakes : undefined}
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
export function NetworkLocator({ site, current, choices, w, h, open, board, mask }: Props) {
  const { zoom } = useViewport()
  if (zoom * site.scale < detailScale)
    return board || mask.mistakes[current] ? (
      <button
        type="button"
        className="return-to-slots nopan nodrag"
        onClick={() => open(site.route.key, current)}
      >
        放大到第 {current + 1} 步填空
      </button>
    ) : null
  return (
    <RouteLocator
      map={site.map}
      mistakes={mask.pending.length ? mask.mistakes : undefined}
      width={w}
      height={h}
      current={current}
      choices={choices}
      locate={(i) => open(site.route.key, i)}
      offset={site}
    />
  )
}
