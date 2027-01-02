import { memo, useMemo, useRef } from 'react'
import { savedRound, stepFeedback } from '../domain/rebuild'
import type { Memory } from '../domain/types'
import { routes } from '../data/routes'
import { ink as paperInk, screenInk } from './marks'
import { network, boundary, pageSize, typography } from './network'
import { paperLabels } from './networkReading'
const { width, height } = pageSize
const symbols = ['base', 'key', 'flow', 'material', 'signal', 'shared', 'quiet'] as const
const screenType = {
  title: screenInk.key,
  chapter: screenInk.key,
  location: screenInk.key,
  molecule: screenInk.base,
  enzyme: screenInk.base,
  entry: 'var(--ink)',
  note: screenInk.quiet,
  aside: screenInk.quiet,
  branch: screenInk.branch,
  shared: screenInk.shared,
  key: screenInk.key,
  signal: screenInk.signal,
  flow: screenInk.flow,
  material: screenInk.material,
} satisfies Record<keyof typeof typography, string>
type Options = {
  training?: Memory
  selected?: string
  highlight?: boolean
  trace?: (key: string) => void
  scale?: number
  open?: (key: string) => void
  locate?: (key: string) => void
}

// All text and pens are native SVG, so the same drawing remains sharp when
// magnified or viewed as a standalone vector page.
export const NetworkPage = memo(function NetworkPage({
  selected,
  open,
  locate,
  training,
  highlight,
  trace,
  scale = 1,
}: Options) {
  const focus = highlight ? selected : undefined
  const press = useRef<{ x: number; y: number } | null>(null)
  const masked = !!training
  const layout = useMemo(() => paperLabels(scale, focus, masked), [scale, focus, masked])
  const factor = Math.min(4.2, 1 / scale)
  const ink = open ? screenInk : paperInk
  const close = scale >= 0.74
  const arrows = !training && scale >= 0.3
  const head = close ? 13 : Math.min(19, 8 * factor)
  const surface = open ? 'var(--paper)' : 'white'
  return (
    <svg
      className="network-sheet"
      data-scale={open ? scale : undefined}
      data-focus={focus}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={'0 0 ' + width + ' ' + height}
      width={width}
      height={height}
      fontFamily="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif"
      textAnchor="middle"
      role="group"
      aria-label="物质代谢关系导图"
    >
      <title>物质代谢关系导图</title>
      <desc>
        {training
          ? '练习中已隐藏反应细节。选择通路继续原位作答，通路名下的线段显示重建进度，红叉表示有待改步骤。'
          : '以糖酵解和三羧酸循环为主线，左侧连接脂质，右侧连接氨基酸和核苷酸。箭头概括主要反应，产物和区室细节见各通路。'}
      </desc>
      <defs>
        {arrows &&
          [...symbols, ...(focus ? ['lit' as const] : [])].map((k) => (
            <marker
              key={k}
              id={'network-' + k}
              markerWidth={head}
              markerHeight={head}
              markerUnits="userSpaceOnUse"
              viewBox="0 0 13 13"
              refX={12}
              refY={6.5}
              orient="auto-start-reverse"
            >
              <path d="M0 1L13 6.5 0 12 2 6.5Z" fill={k === 'lit' ? 'var(--mint)' : ink[k]} />
            </marker>
          ))}
      </defs>
      <rect width={width} height={height} fill={open ? 'transparent' : surface} />
      <g fill="none" aria-hidden="true" className="network-boundary">
        <path d={boundary} stroke={open ? 'var(--wire-control)' : '#ae4242'} strokeWidth={7} />
        <path d={boundary} stroke={surface} strokeWidth={3} />
      </g>
      {!close && (
        <g fill="none" className="network-bridges" aria-hidden="true">
          {network.labels.map(({ x, y, ports }, i) => {
            if (layout[i].visible || !ports?.length) return null
            const lit = layout[i].active
            return (
              <path
                key={i}
                data-lit={lit || undefined}
                d={ports.map(([a, b]) => 'M' + x + ' ' + y + 'L' + a + ' ' + b).join(' ')}
                stroke={lit ? 'var(--mint)' : 'var(--wire-base)'}
                strokeWidth={(lit ? 1.7 : 1.1) * factor}
                opacity={lit ? 0.63 : focus ? 0.34 : 0.6}
                strokeLinecap="round"
              />
            )
          })}
        </g>
      )}
      {focus && (
        <g fill="none" aria-hidden="true" className="network-trace" data-lit>
          {network.lines.map(({ d, owners, dotted }, i) =>
            owners.includes(focus) ? (
              <path
                key={i}
                d={d}
                stroke="var(--mint)"
                strokeWidth={(dotted ? 6 : 9) * factor}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={dotted ? 0.08 : 0.14}
              />
            ) : null,
          )}
        </g>
      )}
      <g fill="none" aria-hidden="true">
        {network.lines.map(({ d, color, both, dotted, end, owners }, i) => {
          const active = !!focus && owners.includes(focus)
          if (scale < 1 && !owners.length) return null
          const main = active && (training || color === 'base' || color === 'quiet')
          const marker = 'url(#network-' + (main ? 'lit' : color) + ')'
          return (
            <path
              key={i}
              className="network-line"
              data-lit={active || undefined}
              d={d}
              stroke={main ? 'var(--mint)' : training ? 'var(--wire-faint)' : ink[color]}
              strokeWidth={
                active
                  ? (dotted ? 1.8 : close ? 2.6 : 2.1) * factor
                  : Math.max(
                      training ? 1.9 : color === 'key' ? 2.6 : dotted ? 1.7 : 2,
                      (dotted ? 0.85 : 1.25) * factor,
                    )
              }
              strokeLinejoin="round"
              strokeDasharray={dotted ? (open ? 4 * factor + ' ' + 4 * factor : '5 5') : undefined}
              markerStart={arrows && both ? marker : undefined}
              markerEnd={arrows && end ? marker : undefined}
            />
          )
        })}
      </g>
      {trace && (
        <g
          aria-hidden="true"
          className="network-pick"
          fill="none"
          stroke="transparent"
          strokeWidth={Math.min(38, 17 / scale)}
          onPointerDown={(e) => {
            press.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
          }}
          onPointerCancel={() => {
            press.current = null
          }}
          onPointerMove={(e) => {
            const p = press.current
            if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) press.current = null
          }}
        >
          {network.lines.map(({ d, owners }, i) =>
            owners.length ? (
              <path
                key={i}
                d={d}
                data-lit={(focus && owners.includes(focus)) || undefined}
                onClick={(e) => {
                  const p = press.current
                  press.current = null
                  if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6)
                    trace(selected && owners.includes(selected) ? selected : owners[0])
                }}
              />
            ) : null,
          )}
        </g>
      )}
      {network.labels.map(({ x, y, style, key }, i) => {
        let text = layout[i].text
        const { active, k, visible, pool, point, box } = layout[i]
        const placed =
          open && (k !== 1 || box.x !== x || box.y !== y)
            ? 'translate(' + box.x + ' ' + box.y + ') scale(' + k + ') translate(' + -x + ' ' + -y + ')'
            : undefined
        if (training && !key) {
          if (i < 3)
            text = ['代谢通路重建', '选择通路，放大后在原位作答', '下划线表示进度，红叉表示有待改步骤'][i]
          else if (style === 'molecule' || style === 'branch' || style === 'shared')
            return (
              <rect
                key={i}
                data-lit={active || undefined}
                aria-hidden="true"
                x={x - 18}
                y={y - 6}
                width={36}
                height={12}
                rx="6"
                fill={active ? 'var(--mint)' : 'var(--wire-faint)'}
                opacity={active ? 0.7 : 0.4}
              />
            )
          else return null
        }
        const cursor =
          key && training?.network
            ? training.network.key === key
              ? { kind: training.network.drill, step: training.network.step }
              : training.network.drills?.[key]
            : undefined
        const kind = cursor?.kind
        const round = key && training ? savedRound(training, key, kind, cursor?.step) : undefined
        const needsWork =
          key &&
          round &&
          [round.order[round.index], ...Object.keys(round.drafts ?? {}).map(Number)].some(
            (i) => i !== undefined && stepFeedback(key, round, i, kind).wrong.some(Boolean),
          )
        const [size, weight, printColour] = typography[style]
        const color = open ? screenType[style] : printColour
        const span = Math.ceil(([...text].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.57 : 1), 0) * size) / 2)
        const entry = key ? routes.find((r) => r.key === key) : undefined
        const focused = !!key && key === selected
        const label = (
          <text
            x={x}
            y={y + size * 0.34}
            fontSize={size}
            fontWeight={active && pool ? 720 : weight}
            fill={color}
            transform={placed}
            display={!visible ? 'none' : undefined}
          >
            {text}
          </text>
        )
        if (key && entry)
          return (
            <g
              key={key}
              role={open ? 'button' : undefined}
              tabIndex={open ? 0 : undefined}
              className="network-link nopan nodrag"
              data-route-key={key}
              data-lit={active || undefined}
              data-point={point || undefined}
              data-collapsed={(!point && !visible) || undefined}
              aria-label={
                text +
                ' · 放大' +
                entry.name +
                '分步详图' +
                (round
                  ? (kind === 'pair' ? ' · 酶和产物 ' : ' · 重建 ') + round.index + '/' + round.order.length
                  : '') +
                (needsWork ? ' · 有待改步骤' : '')
              }
              aria-current={focused ? 'location' : undefined}
              onClick={() => (point && trace ? trace(key) : open?.(key))}
              onFocus={(e) => {
                if (e.target.matches(':focus-visible')) locate?.(key)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  open?.(key)
                }
              }}
            >
              <title>{entry.name + ' · ' + entry.steps.length + ' 步'}</title>
              <rect
                x={visible ? x - span - 6 : x - 7 * factor}
                y={visible ? y - (open ? 16 : 18) : y - 7 * factor}
                width={visible ? span * 2 + 12 : 14 * factor}
                height={visible ? (open ? 32 : 37) : 14 * factor}
                rx={visible ? 6 : 7 * factor}
                transform={visible ? placed : undefined}
                fill={
                  !open || !visible
                    ? 'transparent'
                    : active
                      ? 'var(--mint)'
                      : focused
                        ? 'var(--mark)'
                        : 'var(--honey)'
                }
                fillOpacity={focused ? 1 : 0.6}
                stroke={focused && !active ? 'var(--marker)' : 'none'}
                strokeWidth={2}
              />
              {point && <circle cx={x} cy={y} r={1.8 * factor} fill="var(--marker)" />}
              <path
                display={!visible || active ? 'none' : undefined}
                transform={placed}
                d={'M' + (x - span) + ' ' + (y + 14) + 'h' + 2 * span}
                stroke={open ? 'var(--marker)' : '#aa801b'}
                strokeWidth={2.3}
              />
              {round && (
                <path
                  transform={visible ? placed : undefined}
                  display={!visible ? 'none' : undefined}
                  d={
                    'M' + (x - span) + ' ' + (y + 14) + 'h' + (2 * span * round.index) / round.order.length
                  }
                  stroke={active ? 'var(--on-mint)' : 'var(--mint)'}
                  strokeWidth={3.5}
                />
              )}
              {label}
              {needsWork && visible && (
                <g data-mark="wrong" transform={placed} aria-hidden="true">
                  <circle
                    cx={x + span + 2}
                    cy={y - 13}
                    r="8"
                    fill="var(--rose)"
                    stroke="var(--paper)"
                    strokeWidth={2}
                  />
                  <path
                    d="M-3 -3L3 3M-3 3L3 -3"
                    transform={'translate(' + (x + span + 2) + ' ' + (y - 13) + ')'}
                    stroke="var(--blush)"
                    strokeWidth={2}
                  />
                </g>
              )}
            </g>
          )
        return (
          <g key={i} data-lit={active || undefined} data-label={open ? style : undefined}>
            {open && (pool || network.labels[i].ports?.length) && !visible && (
              <circle
                cx={x}
                cy={y}
                r={Math.min(14, (active ? 3.7 : 2.7) * factor)}
                stroke={active ? 'var(--paper)' : undefined}
                strokeWidth={factor}
                fill={active ? 'var(--mint)' : color}
              />
            )}
            {open && visible && active && pool && (
              <rect
                x={x - span - 6}
                width={2 * span + 12}
                y={y - 15}
                height={30}
                rx={6}
                fill="var(--tea)"
                transform={placed}
              />
            )}
            {visible && style === 'aside' && (
              <rect
                x={x - span - 7}
                y={y - 14}
                width={span * 2 + 14}
                height={28}
                fill={open ? 'var(--soft)' : '#ecf0f1'}
              />
            )}
            {label}
          </g>
        )
      })}
    </svg>
  )
})
